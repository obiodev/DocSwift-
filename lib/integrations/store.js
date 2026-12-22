/**
 * Shared plumbing for every connector: stored connections, CV ingestion into
 * a DocSwift job, and starting the screening run.
 */
import { supabaseAdmin } from "../supabase.js";
import { assertPublicHttpsUrl, safeHttpsRequest } from "./safeHttp.js";
import { uploadCv, removeCvs, incrementCvCount, audit } from "../hrStorage.js";
import { getHrQuotaStatus } from "../hrSubscription.js";
import { normalizeCriteria } from "../hrCriteria.js";
import { encryptSecret, decryptSecret } from "./crypto.js";

export const MAX_CV_BYTES = 5 * 1024 * 1024;
export const BASE_URL = (process.env.NEXTAUTH_URL || "https://getdocswift.com").replace(/\/$/, "");

// ── Connections ──────────────────────────────────────────────────────────

export async function getIntegration(email, provider) {
  const { data } = await supabaseAdmin
    .from("hr_integrations").select("*")
    .eq("user_email", email).eq("provider", provider).maybeSingle();
  return data ?? null;
}

export async function saveIntegration(email, provider, { config, secret, status = "connected" }) {
  const row = {
    user_email: email, provider, status, config: config ?? {},
    last_error: null, updated_at: new Date().toISOString(),
  };
  if (secret !== undefined) row.secret_enc = secret ? encryptSecret(secret) : null;
  const { data, error } = await supabaseAdmin
    .from("hr_integrations").upsert(row, { onConflict: "user_email,provider" }).select("*").single();
  if (error) throw new Error(`saveIntegration: ${error.message}`);
  return data;
}

export const readSecret = (integration) => (integration?.secret_enc ? decryptSecret(integration.secret_enc) : null);

export async function markIntegration(id, patch) {
  await supabaseAdmin.from("hr_integrations").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
}

/** Lease so two server instances never sync the same connection at once. */
export async function claimSyncLock(id, ms = 9 * 60 * 1000) {
  const now = new Date();
  const { data } = await supabaseAdmin
    .from("hr_integrations")
    .update({ sync_lock_until: new Date(now.getTime() + ms).toISOString() })
    .eq("id", id)
    .or(`sync_lock_until.is.null,sync_lock_until.lt.${now.toISOString()}`)
    .select("id");
  return !!data?.length;
}

export async function releaseSyncLock(id) {
  await supabaseAdmin.from("hr_integrations").update({ sync_lock_until: null }).eq("id", id);
}

// ── Files ────────────────────────────────────────────────────────────────

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Detects PDF / DOCX from the bytes first, then from the name. */
export function sniffMime(buffer, filename = "") {
  if (buffer?.length >= 4) {
    if (buffer.subarray(0, 4).toString("latin1") === "%PDF") return "application/pdf";
    if (buffer[0] === 0x50 && buffer[1] === 0x4b && /\.docx$/i.test(filename)) return DOCX;
  }
  if (/\.pdf$/i.test(filename)) return "application/pdf";
  if (/\.docx$/i.test(filename)) return DOCX;
  return null;
}

// SSRF protection lives in safeHttp.js (address checked at connect time)
export { assertPublicHttpsUrl };

/** Downloads a public file with a size cap. */
export async function fetchPublicFile(raw) {
  // Redirects are followed by hand so every hop is checked again (signed S3/Drive links redirect)
  let current = raw, res;
  for (let hop = 0; hop <= 4; hop++) {
    try {
      res = await safeHttpsRequest(current, { timeoutMs: 20_000, maxBytes: MAX_CV_BYTES });
    } catch (err) {
      if (err.code === "TOO_LARGE") throw new Error("Fichier trop volumineux (5 Mo max).");
      throw new Error(err.message || "Téléchargement impossible.");
    }
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      if (hop === 4) throw new Error("Trop de redirections.");
      current = new URL(res.headers.location, current).toString();
      continue;
    }
    break;
  }
  if (res.status < 200 || res.status >= 300) throw new Error(`Téléchargement impossible (${res.status}).`);
  if (res.buffer.length > MAX_CV_BYTES) throw new Error("Fichier trop volumineux (5 Mo max).");
  return res.buffer;
}

// ── Ingestion ────────────────────────────────────────────────────────────

/**
 * Adds one CV to a job. Idempotent on (job, externalApplicationId).
 * Returns { id, duplicate }.
 */
export async function ingestCv(job, { buffer, filename, provider, externalCandidateId = null, externalApplicationId = null, externalRef = {} }) {
  const mime = sniffMime(buffer, filename);
  if (!mime) throw new Error("Format non pris en charge (PDF ou DOCX).");
  if (buffer.length > MAX_CV_BYTES) throw new Error("Fichier trop volumineux (5 Mo max).");

  if (externalApplicationId) {
    const { data: existing } = await supabaseAdmin
      .from("hr_cv_analyses").select("id")
      .eq("job_id", job.id).eq("external_application_id", externalApplicationId).maybeSingle();
    if (existing) return { id: existing.id, duplicate: true };
  }

  const path = await uploadCv(job.id, buffer, mime);
  const { data, error } = await supabaseAdmin.from("hr_cv_analyses").insert({
    job_id: job.id,
    filename: String(filename || "cv").slice(0, 200),
    status: "pending",
    storage_path: path,
    mime_type: mime,
    external_provider: provider,
    external_candidate_id: externalCandidateId,
    external_application_id: externalApplicationId,
    external_ref: externalRef,
    writeback_status: provider === "indeed" ? null : "pending", // Indeed: nothing is sent back
  }).select("id").single();

  if (error) {
    // No row points to the file we just stored: delete it in every error case
    await removeCvs([path]);
    // Lost a race on the unique index: the other insert wins
    if (error.code === "23505") return { id: null, duplicate: true };
    throw new Error(`ingestCv: ${error.message}`);
  }
  await incrementCvCount(job.id, 1);
  return { id: data.id, duplicate: false };
}

/**
 * Starts (or resumes) screening when the job has pending CVs and quota left.
 * Returns "started" | "busy" | "nothing" | "quota" | "inactive".
 */
export async function kickRun(jobId, actor = "system") {
  const { data: job } = await supabaseAdmin
    .from("hr_jobs")
    .select("id, user_email, title, description, criteria, language, cv_count, status, heartbeat_at")
    .eq("id", jobId).maybeSingle();
  if (!job) return "nothing";

  // "processing" left by a dead run is resumed too (startRun puts it back in the queue)
  const { count } = await supabaseAdmin
    .from("hr_cv_analyses").select("id", { count: "exact", head: true })
    .eq("job_id", jobId).in("status", ["pending", "processing"]);
  if (!count) return "nothing";

  const quota = await getHrQuotaStatus(job.user_email);
  if (!quota.active) return "inactive";
  if (quota.remaining !== null && quota.remaining <= 0) return "quota";

  const { startRun } = await import("../hrRun.js"); // lazy: hrRun imports the writeback hook
  const started = await startRun(job, job.user_email, { resume: true }).catch((err) => {
    console.error("[integrations] startRun:", err.message);
    return false;
  });
  if (started) await audit({ jobId, actor, action: "analysis_started", detail: { cvs: count, auto: true } });
  return started ? "started" : "busy";
}

/**
 * First criteria of a job the recruiter activates without having set any.
 * No must-have (it caps the score): the recruiter adds them after review.
 */
export async function draftCriteria({ title, description, language = "fr" }) {
  if (!title || String(description ?? "").trim().length < 40) return [];
  const { suggestCriteria } = await import("../gemini.js");
  const suggested = await suggestCriteria({ jobTitle: title, jobDescription: description.slice(0, 8000), language }).catch(() => []);
  return normalizeCriteria(suggested.map((c) => ({ ...c, must: false })));
}

export function htmlToText(html) {
  return String(html ?? "")
    .replace(/<\s*(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}
