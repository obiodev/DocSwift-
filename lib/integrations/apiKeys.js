/**
 * Public API keys ("dsk_live_...") and signed result callbacks.
 * Only the sha256 of a key is stored; the key is shown once at creation.
 */
import { supabaseAdmin } from "../supabase.js";
import { sha256, randomToken, encryptSecret, decryptSecret, hmac } from "./crypto.js";
import { safeHttpsRequest } from "./safeHttp.js";

export const MAX_KEYS = 5;

export async function createApiKey(email, label = "API") {
  const { count } = await supabaseAdmin
    .from("hr_api_keys").select("id", { count: "exact", head: true })
    .eq("user_email", email).is("revoked_at", null);
  if ((count ?? 0) >= MAX_KEYS) throw Object.assign(new Error("MAX_KEYS"), { code: "MAX_KEYS" });

  const key = `dsk_live_${randomToken(24)}`;
  const signingSecret = `whsec_${randomToken(24)}`;
  const { data, error } = await supabaseAdmin.from("hr_api_keys").insert({
    user_email: email,
    label: String(label || "API").trim().slice(0, 60) || "API",
    prefix: key.slice(0, 13),
    key_hash: sha256(key),
    signing_secret_enc: encryptSecret(signingSecret),
  }).select("id, label, prefix, created_at").single();
  if (error) throw new Error(`createApiKey: ${error.message}`);
  return { ...data, key, signing_secret: signingSecret };
}

export async function listApiKeys(email) {
  const { data } = await supabaseAdmin
    .from("hr_api_keys").select("id, label, prefix, created_at, last_used_at")
    .eq("user_email", email).is("revoked_at", null).order("created_at", { ascending: false });
  return data ?? [];
}

export async function revokeApiKey(email, id) {
  await supabaseAdmin.from("hr_api_keys").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("user_email", email);
}

/** Resolves `Authorization: Bearer dsk_live_...` to { keyId, email }, or null. */
export async function authenticateApiKey(request) {
  const header = request.headers.get("authorization") || "";
  const key = header.replace(/^Bearer\s+/i, "").trim() || request.headers.get("x-api-key") || "";
  if (!key.startsWith("dsk_live_")) return null;
  const { data } = await supabaseAdmin
    .from("hr_api_keys").select("id, user_email, revoked_at").eq("key_hash", sha256(key)).maybeSingle();
  if (!data || data.revoked_at) return null;
  supabaseAdmin.from("hr_api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", data.id).then(() => {});
  return { keyId: data.id, email: data.user_email };
}

// ── Result payload + callback ───────────────────────────────────────────

export function resultPayload(cv, job) {
  return {
    id: cv.id,
    job_id: cv.job_id,
    job_title: job?.title ?? null,
    external_id: cv.external_application_id ?? null,
    filename: cv.filename,
    status: cv.status === "processing" ? "pending" : cv.status, // pending | recommended | consider | rejected | error
    score: cv.score,
    summary: cv.summary,
    strengths: cv.strengths ?? [],
    weaknesses: cv.weaknesses ?? [],
    criteria: cv.criteria_results ?? [],
    decision: cv.decision ?? null,
    error: cv.status === "error" ? cv.error_msg : null,
  };
}

/** POSTs the result to the callback URL given at upload, signed with HMAC-SHA256. */
export async function sendCallback(cvId) {
  const { data: cv } = await supabaseAdmin.from("hr_cv_analyses").select("*").eq("id", cvId).maybeSingle();
  const url = cv?.external_ref?.callback_url;
  const keyId = cv?.external_ref?.api_key_id;
  if (!url || !keyId) return;
  const { data: key } = await supabaseAdmin.from("hr_api_keys").select("signing_secret_enc, revoked_at").eq("id", keyId).maybeSingle();
  if (!key || key.revoked_at) return;
  const { data: job } = await supabaseAdmin.from("hr_jobs").select("id, title").eq("id", cv.job_id).maybeSingle();

  const body = JSON.stringify({ event: "cv.analyzed", data: resultPayload(cv, job), sent_at: new Date().toISOString() });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = hmac(decryptSecret(key.signing_secret_enc), `${timestamp}.${body}`);

  let error = null;
  try {
    // Re-validated at send time: the address is checked when the socket connects
    // (no DNS rebinding between check and connection), redirects are never followed.
    const res = await safeHttpsRequest(url, {
      method: "POST", timeoutMs: 15_000, maxBytes: 64 * 1024,
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        "X-DocSwift-Timestamp": timestamp,
        "X-DocSwift-Signature": `sha256=${signature}`,
      },
      body,
    });
    if (res.status >= 300 && res.status < 400) error = `HTTP ${res.status} (redirection refusée)`;
    else if (res.status < 200 || res.status >= 300) error = `HTTP ${res.status}`;
  } catch (err) { error = err.code === "TOO_LARGE" ? null : err.message; } // a large reply still means delivered

  await supabaseAdmin.from("hr_cv_analyses").update({
    writeback_status: error ? "error" : "done",
    writeback_error: error?.slice(0, 500) ?? null,
    writeback_attempts: (cv.writeback_attempts ?? 0) + 1,
    writeback_at: new Date().toISOString(),
  }).eq("id", cvId);
}
