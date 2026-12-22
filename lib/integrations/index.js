/**
 * Entry points used outside the integrations folder:
 * - afterAnalysis(cvId): called by hrRun when a CV is scored → write-back
 * - syncAll(): one tick for every connected integration (scheduler / cron)
 * - setScreening(job, enabled): the recruiter turns a job's screening on or off
 */
import { supabaseAdmin } from "../supabase.js";
import { claimSyncLock, releaseSyncLock, markIntegration, getIntegration, draftCriteria, kickRun } from "./store.js";
import { audit, purgeExpiredCvs } from "../hrStorage.js";
import { normalizeCriteria } from "../hrCriteria.js";
import * as zoho from "./zoho.js";
import { isHrActive } from "../hrSubscription.js";

const SYNC_PARALLEL = 3;
const SYNCERS = { [zoho.PROVIDER]: zoho.syncIntegration };

export async function afterAnalysis(cvId) {
  const { data: cv } = await supabaseAdmin
    .from("hr_cv_analyses").select("id, external_provider").eq("id", cvId).maybeSingle();
  if (!cv?.external_provider) return;
  if (cv.external_provider === zoho.PROVIDER) return zoho.writeBackById(cvId);
  if (cv.external_provider === "api") {
    const { sendCallback } = await import("./apiKeys.js");
    return sendCallback(cvId);
  }
}

/**
 * hr_jobs.sync_enabled = the recruiter turned screening on for this job. Until
 * then, CVs received by the API or Indeed wait as "pending" and Zoho is not read.
 * Returns { sync_enabled } or { error }.
 */
export async function setScreening(job, enabled, { description, actor }) {
  if (!enabled) {
    const { error } = await supabaseAdmin.from("hr_jobs").update({ sync_enabled: false }).eq("id", job.id);
    if (error) throw new Error(error.message);
    // A run in progress loses its lease and stops; the CVs left stay "pending"
    await supabaseAdmin.from("hr_jobs").update({ status: "done", error_msg: null }).eq("id", job.id).eq("status", "analyzing");
    await audit({ jobId: job.id, actor, action: "screening_disabled" });
    return { sync_enabled: false };
  }

  const text = String(description ?? "").trim().slice(0, 8000) || String(job.description ?? "").trim();
  if (!text) return { error: "DESCRIPTION_REQUIRED" }; // Indeed sends no job description
  const patch = { sync_enabled: true, description: text };
  if (!normalizeCriteria(job.criteria).length) patch.criteria = await draftCriteria({ title: job.title, description: text, language: job.language });
  const { error } = await supabaseAdmin.from("hr_jobs").update(patch).eq("id", job.id);
  if (error) throw new Error(error.message);
  await audit({ jobId: job.id, actor, action: "screening_enabled" });

  if (job.source === zoho.PROVIDER) {
    const integration = await getIntegration(job.user_email, zoho.PROVIDER);
    if (integration && integration.status !== "disconnected") syncOne(integration).catch((err) => console.error("[screening] sync:", err.message));
  } else {
    await kickRun(job.id, actor); // CVs that were waiting
  }
  return { sync_enabled: true };
}

/** Syncs one connection under a lease. Returns the summary or null if locked. */
export async function syncOne(integration) {
  const sync = SYNCERS[integration.provider];
  if (!sync || !integration.secret_enc) return null;
  // No active HR subscription: nothing is imported (and no AI call is spent)
  if (!(await isHrActive(integration.user_email))) return { skipped: "SUBSCRIPTION_INACTIVE" };
  if (!(await claimSyncLock(integration.id))) return null;
  try {
    const summary = await sync(integration);
    await markIntegration(integration.id, { status: "connected", last_sync_at: new Date().toISOString(), last_error: null });
    return summary;
  } catch (err) {
    console.error(`[integrations] ${integration.provider} ${integration.id}:`, err.message);
    await markIntegration(integration.id, { status: "error", last_error: err.message.slice(0, 300), last_sync_at: new Date().toISOString() });
    return { error: err.message };
  } finally {
    await releaseSyncLock(integration.id);
  }
}

export async function syncAll() {
  const { data } = await supabaseAdmin
    .from("hr_integrations").select("*")
    .in("provider", Object.keys(SYNCERS)).neq("status", "disconnected").not("secret_enc", "is", null);
  // A few accounts at a time: one large account does not hold up the others,
  // and each account has its own lease, so two instances never sync it twice.
  const list = data ?? [], results = [];
  for (let i = 0; i < list.length; i += SYNC_PARALLEL) {
    const batch = list.slice(i, i + SYNC_PARALLEL);
    const out = await Promise.all(batch.map((it) => syncOne(it).catch((err) => ({ error: err.message }))));
    batch.forEach((it, k) => results.push({ id: it.id, result: out[k] }));
  }
  await import("../hrRun.js").then((m) => m.resumeStaleRuns()).catch((err) => console.error("[integrations] resume:", err.message));
  await purgeExpiredCvs().catch((err) => console.error("[integrations] purge:", err.message));
  return results;
}
