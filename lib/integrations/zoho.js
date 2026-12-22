/**
 * Zoho Recruit connector (API v2, OAuth 2.0, multi data center).
 *
 * Flow: nothing is imported until the recruiter turns screening on for a job
 * opening (or opts in to auto mode); those openings are polled; each associated
 * candidate with a resume is downloaded and screened; the score is written
 * back on the candidate (custom fields + tag + note). DocSwift never changes
 * the candidate status in Zoho: the recruiter decides.
 *
 * Env: ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET (+ optional ZOHO_CLIENT_SECRET_EU,
 * _IN, _AU, _JP, _CA, _SA, _UK when Multi-DC gives a different secret per DC).
 */
import { supabaseAdmin } from "../supabase.js";
import { audit } from "../hrStorage.js";
import {
  BASE_URL, getIntegration, saveIntegration, readSecret, markIntegration,
  ingestCv, kickRun, htmlToText, draftCriteria, MAX_CV_BYTES,
} from "./store.js";

export const PROVIDER = "zoho_recruit";
const SCOPES = "ZohoRecruit.modules.all,ZohoRecruit.settings.all";
const NEW_CVS_PER_JOB_PER_TICK = 40;
const MAX_ASSOCIATE_PAGES = 10;

// Custom fields the recruiter creates on the Candidates module (API names).
export const DEFAULT_FIELDS = {
  score:   "DocSwift_Score",
  status:  "DocSwift_Statut",
  summary: "DocSwift_Resume",
  link:    "DocSwift_Lien",
};

const STATUS_LABEL = { recommended: "Recommandé", consider: "À considérer", rejected: "Non retenu" };

export const redirectUri = () => `${BASE_URL}/api/integrations/zoho/callback`;
export const isConfigured = () => !!(process.env.ZOHO_CLIENT_ID && process.env.ZOHO_CLIENT_SECRET);

// accounts.zoho.eu → "EU", accounts.zohocloud.ca → "CA", accounts.zoho.com → ""
function dcSuffix(accountsServer) {
  const host = new URL(accountsServer).hostname;
  if (host.endsWith("zoho.com")) return "";
  if (host.endsWith(".com.au")) return "AU";
  if (host.endsWith("zohocloud.ca")) return "CA";
  return host.split(".").pop().toUpperCase();
}

function clientSecret(accountsServer) {
  const suffix = dcSuffix(accountsServer);
  return (suffix && process.env[`ZOHO_CLIENT_SECRET_${suffix}`]) || process.env.ZOHO_CLIENT_SECRET;
}

// Zoho data centers (the callback's accounts-server must be one of them)
const ZOHO_ACCOUNTS_HOSTS = new Set([
  "accounts.zoho.com", "accounts.zoho.eu", "accounts.zoho.in", "accounts.zoho.com.au",
  "accounts.zoho.jp", "accounts.zohocloud.ca", "accounts.zoho.sa", "accounts.zoho.uk", "accounts.zoho.com.cn",
]);

/** Only Zoho's own accounts servers are accepted from the OAuth callback. */
export function safeAccountsServer(raw) {
  try {
    const u = new URL(raw || "https://accounts.zoho.com");
    if (u.protocol === "https:" && ZOHO_ACCOUNTS_HOSTS.has(u.hostname)) return u.origin;
  } catch { /* fall through */ }
  return "https://accounts.zoho.com";
}

// accounts.zoho.eu → https://recruit.zoho.eu
const recruitHost = (accountsServer) => `https://${new URL(accountsServer).hostname.replace(/^accounts\./, "recruit.")}`;

export function authorizeUrl(state) {
  const p = new URLSearchParams({
    scope: SCOPES, client_id: process.env.ZOHO_CLIENT_ID, response_type: "code",
    access_type: "offline", prompt: "consent", redirect_uri: redirectUri(), state,
  });
  return `https://accounts.zoho.com/oauth/v2/auth?${p}`;
}

/** Exchanges the OAuth code and stores the connection. */
export async function completeOAuth(email, { code, accountsServer, language }) {
  const accounts = safeAccountsServer(accountsServer);
  const res = await fetch(`${accounts}/oauth/v2/token`, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code", code, redirect_uri: redirectUri(),
      client_id: process.env.ZOHO_CLIENT_ID, client_secret: clientSecret(accounts),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error || !data.refresh_token) throw new Error(`Zoho OAuth: ${data.error || res.status}`);

  const previous = await getIntegration(email, PROVIDER);
  const integration = await saveIntegration(email, PROVIDER, {
    config: { ...(previous?.config ?? {}), accounts_server: accounts, recruit_host: recruitHost(accounts), fields: previous?.config?.fields ?? DEFAULT_FIELDS,
      language: previous?.config?.language ?? (["fr", "en", "ar"].includes(language) ? language : "fr") },
    secret: data.refresh_token,
  });
  tokenCache.set(integration.id, { token: data.access_token, exp: Date.now() + (Number(data.expires_in) || 3600) * 1000 - 60_000 });
  // Reconnected: results that failed to write back get a fresh set of attempts
  await resetWritebacks(email);
  return integration;
}

export async function disconnect(email) {
  const integration = await getIntegration(email, PROVIDER);
  if (!integration) return;
  try {
    const refresh = readSecret(integration);
    if (refresh) await fetch(`${integration.config.accounts_server}/oauth/v2/token/revoke?token=${encodeURIComponent(refresh)}`, { method: "POST" });
  } catch (err) { console.error("[zoho] revoke:", err.message); }
  tokenCache.delete(integration.id);
  await markIntegration(integration.id, { status: "disconnected", secret_enc: null });
  await supabaseAdmin.from("hr_jobs").update({ sync_enabled: false }).eq("user_email", email).eq("source", PROVIDER);
}

// ── API client ───────────────────────────────────────────────────────────

const tokenCache = new Map(); // integration.id → { token, exp }
const refreshing = new Map(); // integration.id → in-flight refresh (one at a time: Zoho rate-limits token generation)

function authError(detail) {
  const err = new Error(`Connexion Zoho expirée ou révoquée (${detail}). Reconnectez Zoho Recruit.`);
  err.auth = true;
  return err;
}

/**
 * Access token from the cache, or refreshed. `rejected`: a token Zoho just
 * answered 401 to — it is dropped and a new one is obtained, unless another
 * request has already refreshed it meanwhile.
 */
async function accessToken(integration, { rejected = null } = {}) {
  const cached = tokenCache.get(integration.id);
  if (cached && cached.exp > Date.now() && cached.token !== rejected) return cached.token;
  if (cached && cached.token === rejected) tokenCache.delete(integration.id);
  if (refreshing.has(integration.id)) return refreshing.get(integration.id);

  const refresh = (async () => {
    const accounts = integration.config.accounts_server;
    const res = await fetch(`${accounts}/oauth/v2/token`, {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token", refresh_token: readSecret(integration),
        client_id: process.env.ZOHO_CLIENT_ID, client_secret: clientSecret(accounts),
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) throw authError(data.error || res.status);
    tokenCache.set(integration.id, { token: data.access_token, exp: Date.now() + (Number(data.expires_in) || 3600) * 1000 - 60_000 });
    return data.access_token;
  })().finally(() => refreshing.delete(integration.id));
  refreshing.set(integration.id, refresh);
  return refresh;
}

async function zoho(integration, path, { method = "GET", query, body, raw = false } = {}) {
  const url = new URL(`${integration.config.recruit_host}/recruit/v2${path}`);
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  const doFetch = (token) => fetch(url, {
    method,
    headers: { Authorization: `Zoho-oauthtoken ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const token = await accessToken(integration);
  let res = await doFetch(token);
  if (res.status === 401) {
    // The cached token is invalid: drop it and retry once with a fresh one, never with the same
    const fresh = await accessToken(integration, { rejected: token });
    res = await doFetch(fresh);
    if (res.status === 401) throw authError("401");
  }
  if (raw) {
    if (!res.ok) throw new Error(`Zoho ${method} ${path}: ${res.status}`);
    return res;
  }
  if (res.status === 204) return { data: [], info: {} };
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Zoho ${method} ${path}: ${data.code || res.status} ${data.message || ""}`.trim());
  return data;
}

// ── Job openings ─────────────────────────────────────────────────────────

export async function listJobOpenings(integration) {
  const out = [];
  for (let page = 1; page <= 5; page++) {
    const res = await zoho(integration, "/Job_Openings", { query: { page, per_page: 200, sort_by: "Created_Time", sort_order: "desc" } });
    for (const j of res.data ?? []) {
      out.push({
        id: String(j.id),
        title: j.Posting_Title || j.Job_Opening_Name || "Sans titre",
        status: j.Job_Opening_Status || null,
        city: j.City || null,
        client: j.Client_Name?.name || null,
        created: j.Created_Time || null,
      });
    }
    if (!res.info?.more_records) break;
  }
  return out;
}

async function getJobOpening(integration, id) {
  const res = await zoho(integration, `/Job_Openings/${encodeURIComponent(id)}`);
  return res.data?.[0] ?? null;
}

/** Creates (or re-enables) the DocSwift job linked to a Zoho job opening. */
export async function enableJobOpening(email, integration, externalId, { criteria = [], language = "fr", auto = false } = {}) {
  const { data: existing } = await supabaseAdmin
    .from("hr_jobs").select("id")
    .eq("user_email", email).eq("source", PROVIDER).eq("external_id", externalId).maybeSingle();
  if (existing) {
    const patch = { sync_enabled: true };
    if (criteria.length) patch.criteria = criteria;
    await supabaseAdmin.from("hr_jobs").update(patch).eq("id", existing.id);
    return existing.id;
  }
  const opening = await getJobOpening(integration, externalId);
  if (!opening) throw new Error("Annonce Zoho introuvable.");
  const title = String(opening.Posting_Title || opening.Job_Opening_Name || "Annonce Zoho").slice(0, 200);
  const description = (htmlToText(opening.Job_Description) || title).slice(0, 8000);
  if (!criteria.length) criteria = await draftCriteria({ title, description, language });
  const { data, error } = await supabaseAdmin.from("hr_jobs").insert({
    user_email: email, title, description, criteria, language,
    source: PROVIDER, external_id: externalId, sync_enabled: true,
  }).select("id").single();
  if (error) throw new Error(`enableJobOpening: ${error.message}`);
  await audit({ jobId: data.id, actor: email, action: "job_created", detail: { source: PROVIDER, external_id: externalId, criteria, auto } });
  return data.id;
}

// ── Sync ─────────────────────────────────────────────────────────────────

const RESUME_EXT = /\.(pdf|docx)$/i;

// Candidates without a usable CV are retried every 6 h, not every tick (API credits)
const skipUntil = new Map();
const SKIP_MS = 6 * 60 * 60 * 1000;
const skipKey = (jobId, candidateId) => `${jobId}:${candidateId}`;
function skip(jobId, candidateId) { skipUntil.set(skipKey(jobId, candidateId), Date.now() + SKIP_MS); }
function isSkipped(jobId, candidateId) {
  const until = skipUntil.get(skipKey(jobId, candidateId));
  if (!until) return false;
  if (until < Date.now()) { skipUntil.delete(skipKey(jobId, candidateId)); return false; }
  return true;
}

async function pickResume(integration, candidateId) {
  const res = await zoho(integration, `/Candidates/${candidateId}/Attachments`);
  const files = (res.data ?? []).filter((a) => RESUME_EXT.test(a.File_Name || ""));
  if (!files.length) return null;
  const isResume = (a) => /resume|cv/i.test(`${a.Category?.name ?? a.Attachment_Category ?? ""} ${a.File_Name}`);
  files.sort((a, b) => (isResume(b) - isResume(a)) || String(b.Modified_Time).localeCompare(String(a.Modified_Time)));
  const f = files[0];
  if (Number(f.Size) > MAX_CV_BYTES) return { tooLarge: true, name: f.File_Name };
  return f;
}

async function downloadAttachment(integration, candidateId, attachmentId) {
  const res = await zoho(integration, `/Candidates/${candidateId}/Attachments/${attachmentId}`, { raw: true });
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_CV_BYTES) throw new Error("CV trop volumineux (5 Mo max).");
  return buffer;
}

/**
 * The CV of an imported candidate, fetched from Zoho on demand (DocSwift keeps
 * no copy). The analysed attachment first; if it was replaced in Zoho, the
 * candidate's current CV. Returns null when Zoho has none any more.
 */
export async function fetchCandidateCv(email, cv) {
  const integration = await getIntegration(email, PROVIDER);
  if (!integration?.secret_enc || integration.status === "disconnected") throw authError("disconnected");
  const known = cv.external_ref?.zoho_attachment_id;
  if (known) {
    try { return await downloadAttachment(integration, cv.external_candidate_id, known); }
    catch (err) { if (err.auth) throw err; }
  }
  const file = await pickResume(integration, cv.external_candidate_id);
  return file && !file.tooLarge ? downloadAttachment(integration, cv.external_candidate_id, file.id) : null;
}

/** Pulls new candidates of one linked job opening. Returns counts. */
async function syncJob(integration, job) {
  const { data: known } = await supabaseAdmin
    .from("hr_cv_analyses").select("external_candidate_id").eq("job_id", job.id).not("external_candidate_id", "is", null);
  const seen = new Set((known ?? []).map((r) => r.external_candidate_id));

  let added = 0, skipped = 0;
  for (let page = 1; page <= MAX_ASSOCIATE_PAGES && added < NEW_CVS_PER_JOB_PER_TICK; page++) {
    const res = await zoho(integration, `/Job_Openings/${encodeURIComponent(job.external_id)}/associate`, { query: { page, per_page: 200 } });
    for (const c of res.data ?? []) {
      const candidateId = String(c.id);
      if (seen.has(candidateId)) continue;
      if (added >= NEW_CVS_PER_JOB_PER_TICK) break;
      if (c.Is_Attachment_Present === false || isSkipped(job.id, candidateId)) { skipped++; continue; }
      try {
        const file = await pickResume(integration, candidateId);
        if (!file || file.tooLarge) { skip(job.id, candidateId); skipped++; continue; }
        const buffer = await downloadAttachment(integration, candidateId, file.id);
        const name = [c.Full_Name || [c.First_Name, c.Last_Name].filter(Boolean).join(" "), file.File_Name].filter(Boolean).join(" — ");
        const r = await ingestCv(job, {
          buffer, filename: name, provider: PROVIDER,
          externalCandidateId: candidateId,
          externalApplicationId: `${job.external_id}:${candidateId}`,
          externalRef: { zoho_candidate_ref: c.Candidate_ID ?? null, zoho_attachment_id: String(file.id) },
        });
        seen.add(candidateId);
        if (!r.duplicate) added++;
      } catch (err) {
        console.error(`[zoho] candidate ${candidateId}:`, err.message);
        if (err.auth) throw err;
        skip(job.id, candidateId);
        skipped++;
      }
    }
    if (!res.info?.more_records) break;
  }
  await supabaseAdmin.from("hr_jobs").update({ last_synced_at: new Date().toISOString() }).eq("id", job.id);
  return { added, skipped };
}

// Zoho "open" statuses (default picklist value is "In-progress"; some accounts rename it)
const OPEN_STATUS = /^\s*(in[\s-]?progress|en cours|open|ouverte?|active)\s*$/i;
const AUTO_ENABLE_PER_TICK = 5; // new openings linked per tick (criteria suggestion costs one AI call each)

/**
 * Auto mode, off unless the recruiter switched it on (config.auto_screen): every
 * open Zoho job opening not yet known to DocSwift is linked and screened. An
 * opening the recruiter turned off stays off (it already exists in hr_jobs).
 * The former key, auto_enable, was set without asking: it is ignored.
 */
async function autoEnableOpenings(integration) {
  if (integration.config?.auto_screen !== true) return 0;
  const res = await zoho(integration, "/Job_Openings", { query: { page: 1, per_page: 50, sort_by: "Created_Time", sort_order: "desc" } });
  const open = (res.data ?? []).filter((j) => OPEN_STATUS.test(String(j.Job_Opening_Status ?? "")));
  if (!open.length) return 0;

  const { data: known } = await supabaseAdmin
    .from("hr_jobs").select("external_id")
    .eq("user_email", integration.user_email).eq("source", PROVIDER)
    .in("external_id", open.map((j) => String(j.id)));
  const knownIds = new Set((known ?? []).map((k) => k.external_id));
  const fresh = open.filter((j) => !knownIds.has(String(j.id))).slice(0, AUTO_ENABLE_PER_TICK);

  const language = integration.config?.language || "fr";
  let enabled = 0;
  for (const j of fresh) {
    try {
      await enableJobOpening(integration.user_email, integration, String(j.id), { language, auto: true });
      enabled++;
    } catch (err) {
      console.error(`[zoho] auto-enable ${j.id}:`, err.message);
    }
  }
  return enabled;
}

/** One sync tick for a connection: new openings, new CVs, auto-run, pending writebacks. */
export async function syncIntegration(integration) {
  const autoEnabled = await autoEnableOpenings(integration);
  const { data: jobs } = await supabaseAdmin
    .from("hr_jobs").select("id, external_id, title")
    .eq("user_email", integration.user_email).eq("source", PROVIDER).eq("sync_enabled", true);

  const summary = { jobs: jobs?.length ?? 0, autoEnabled, added: 0, skipped: 0, runs: {} };
  for (const job of jobs ?? []) {
    const r = await syncJob(integration, job);
    summary.added += r.added;
    summary.skipped += r.skipped;
    summary.runs[job.id] = await kickRun(job.id);
  }
  await retryWritebacks(integration);
  return summary;
}

// ── Write-back ───────────────────────────────────────────────────────────

/** Writes one finished analysis back on the Zoho candidate. */
export async function writeBack(integration, cv, job) {
  const fields = { ...DEFAULT_FIELDS, ...(integration.config?.fields ?? {}) };
  const label = STATUS_LABEL[cv.status] ?? cv.status;
  const link = `${BASE_URL}/hr/dashboard?job=${job.id}`;
  const errors = [];

  // 1. Custom fields (latest score for this candidate)
  try {
    const record = { id: cv.external_candidate_id };
    if (fields.score)   record[fields.score]   = cv.score;
    if (fields.status)  record[fields.status]  = label;
    if (fields.summary) record[fields.summary] = String(cv.summary ?? "").slice(0, 250);
    if (fields.link)    record[fields.link]    = link;
    const res = await zoho(integration, "/Candidates", { method: "PUT", body: { data: [record] } });
    const item = res.data?.[0];
    if (item && item.status === "error") errors.push(`champs: ${item.code}${item.details?.api_name ? ` (${item.details.api_name})` : ""}`);
  } catch (err) { if (err.auth) throw err; errors.push(`champs: ${err.message}`); }

  // 2. Tag, to filter in Zoho views
  try {
    await zoho(integration, "/Candidates/actions/add_tags", {
      method: "POST", query: { ids: cv.external_candidate_id, tag_names: `DocSwift ${label}` },
    });
  } catch (err) { if (err.auth) throw err; errors.push(`tag: ${err.message}`); }

  // 3. Note: keeps the per-job history when a candidate applies to several jobs
  try {
    const content = [
      `${job.title} — ${cv.score}/100 (${label})`,
      cv.summary ? `Résumé : ${cv.summary}` : null,
      cv.strengths?.length ? `Points forts : ${cv.strengths.join(" ; ")}` : null,
      cv.weaknesses?.length ? `Points faibles : ${cv.weaknesses.join(" ; ")}` : null,
      `Détail : ${link}`,
      "Suggestion de l'IA : la décision reste au recruteur.",
    ].filter(Boolean).join("\n");
    await zoho(integration, "/Notes", {
      method: "POST", body: { data: [{ Parent_Id: cv.external_candidate_id, se_module: "Candidates", Note_Title: `DocSwift — ${cv.score}/100`, Note_Content: content }] },
    });
  } catch (err) { if (err.auth) throw err; errors.push(`note: ${err.message}`); }

  return errors;
}

const WRITEBACK_COLUMNS = "id, job_id, score, status, summary, strengths, weaknesses, external_candidate_id, writeback_status, writeback_attempts, writeback_at";

// Retry policy for failed write-backs: at most MAX_WRITEBACK_ATTEMPTS, spaced
// 15 min, 30 min, 1 h, 2 h. Past that the row stays "error" until the recruiter
// reconnects Zoho or changes the field mapping (resetWritebacks), which gives it
// a fresh set of attempts. "partial" rows (fields written, note or tag failed)
// are not retried: a retry would duplicate the note on the candidate.
export const MAX_WRITEBACK_ATTEMPTS = 5;
const WRITEBACK_BACKOFF_MS = 15 * 60 * 1000;

function writebackDue(cv, now = Date.now()) {
  const attempts = cv.writeback_attempts ?? 0;
  if (attempts >= MAX_WRITEBACK_ATTEMPTS) return false;
  if (!attempts || !cv.writeback_at) return true;
  return now - new Date(cv.writeback_at).getTime() >= WRITEBACK_BACKOFF_MS * 2 ** (attempts - 1);
}

async function writeBackRow(integration, cv, job) {
  let errors;
  try {
    errors = await writeBack(integration, cv, job);
  } catch (err) {
    // Connection problem (token revoked...): not the row's fault, no attempt is used
    if (err.auth) throw err;
    errors = [err.message];
  }
  const status = !errors.length ? "done" : errors.length >= 3 ? "error" : "partial";
  const { error } = await supabaseAdmin.from("hr_cv_analyses").update({
    writeback_status: status,
    writeback_error: errors.length ? errors.join(" | ").slice(0, 500) : null,
    writeback_attempts: (cv.writeback_attempts ?? 0) + 1,
    writeback_at: new Date().toISOString(),
  }).eq("id", cv.id);
  if (error) console.error(`[zoho] write-back status ${cv.id}:`, error.message);
}

/**
 * Gives failed write-backs a fresh set of attempts, after the recruiter fixed
 * the connection (reconnect) or the configuration (field names).
 */
export async function resetWritebacks(email) {
  const { data: jobs } = await supabaseAdmin
    .from("hr_jobs").select("id").eq("user_email", email).eq("source", PROVIDER);
  if (!jobs?.length) return 0;
  const { data, error } = await supabaseAdmin
    .from("hr_cv_analyses").update({ writeback_attempts: 0 })
    .in("job_id", jobs.map((j) => j.id)).eq("writeback_status", "error")
    .select("id");
  if (error) { console.error("[zoho] resetWritebacks:", error.message); return 0; }
  return data?.length ?? 0;
}

export async function writeBackById(cvId) {
  const { data: cv } = await supabaseAdmin.from("hr_cv_analyses").select(WRITEBACK_COLUMNS).eq("id", cvId).maybeSingle();
  if (!cv?.external_candidate_id || !["recommended", "consider", "rejected"].includes(cv.status)) return;
  const { data: job } = await supabaseAdmin.from("hr_jobs").select("id, title, user_email").eq("id", cv.job_id).maybeSingle();
  const integration = job && await getIntegration(job.user_email, PROVIDER);
  if (!integration || integration.status === "disconnected" || !integration.secret_enc) return;
  try {
    await writeBackRow(integration, cv, job);
  } catch (err) {
    // Auth problem: the row stays pending and is retried by the next sync once reconnected
    console.error(`[zoho] write-back ${cvId}:`, err.message);
  }
}

async function retryWritebacks(integration) {
  const { data: jobs } = await supabaseAdmin
    .from("hr_jobs").select("id, title").eq("user_email", integration.user_email).eq("source", PROVIDER);
  if (!jobs?.length) return;
  const byId = new Map(jobs.map((j) => [j.id, j]));
  const { data: rows, error } = await supabaseAdmin
    .from("hr_cv_analyses").select(WRITEBACK_COLUMNS)
    .in("job_id", jobs.map((j) => j.id))
    .in("writeback_status", ["pending", "error"])
    .in("status", ["recommended", "consider", "rejected"])
    .lt("writeback_attempts", MAX_WRITEBACK_ATTEMPTS)
    .order("writeback_at", { ascending: true, nullsFirst: true })
    .limit(200);
  if (error) { console.error("[zoho] retryWritebacks:", error.message); return; }
  const due = (rows ?? []).filter((cv) => writebackDue(cv)).slice(0, 50);
  // An auth error stops the loop and surfaces on the connection (syncOne marks it "error")
  for (const cv of due) await writeBackRow(integration, cv, byId.get(cv.job_id));
}
