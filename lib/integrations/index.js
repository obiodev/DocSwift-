/**
 * Entry points used outside the integrations folder:
 * - afterAnalysis(cvId): called by hrRun when a CV is scored → write-back
 * - syncAll(): one tick for every connected integration (scheduler / cron)
 */
import { supabaseAdmin } from "../supabase.js";
import { claimSyncLock, releaseSyncLock, markIntegration } from "./store.js";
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
  return results;
}
