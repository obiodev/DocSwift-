import { NextResponse }  from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { audit }         from "@/lib/hrStorage";
import { getHrQuotaStatus } from "@/lib/hrSubscription";
import { requireApiKey, apiError } from "@/lib/integrations/publicApi";
import { ingestCv, kickRun, fetchPublicFile, assertPublicHttpsUrl, MAX_CV_BYTES } from "@/lib/integrations/store";
import { readFormDataLimited, readJsonLimited, base64DecodedSize, BodyTooLargeError } from "@/lib/bodyLimit";

// One CV per call. Body caps (checked on the bytes actually received):
const MAX_MULTIPART_BYTES = MAX_CV_BYTES + 512 * 1024;                          // file + form fields
const MAX_JSON_BYTES      = Math.ceil((MAX_CV_BYTES * 4) / 3) + 64 * 1024;      // base64 of 5 MB + fields

// ── POST /api/v1/jobs/{id}/cvs — sends one CV ──
// It is screened right away if the recruiter turned screening on for the job, else it waits.
// multipart/form-data: file, external_id?, callback_url?
// application/json:    { file_url | file_base64 + filename, external_id?, callback_url? }
export async function POST(request, { params }) {
  const { auth, error } = await requireApiKey(request);
  if (error) return error;
  const { id } = await params;

  const { data: job } = await supabaseAdmin
    .from("hr_jobs").select("id, user_email, title, sync_enabled").eq("id", id).maybeSingle();
  if (!job || job.user_email !== auth.email) return apiError(404, "JOB_NOT_FOUND", "Analyse introuvable.");

  const quota = await getHrQuotaStatus(auth.email);
  if (quota.remaining !== null && quota.remaining <= 0) return apiError(402, "QUOTA_EXCEEDED", `Quota mensuel atteint (${quota.used}/${quota.quota}).`);

  let buffer, filename, externalId, callbackUrl;
  try {
    if ((request.headers.get("content-type") || "").includes("multipart/form-data")) {
      const form = await readFormDataLimited(request, MAX_MULTIPART_BYTES);
      const file = form.get("file");
      if (!file || typeof file === "string") return apiError(400, "MISSING_FILE", "Champ « file » manquant.");
      if (file.size > MAX_CV_BYTES) return apiError(413, "FILE_TOO_LARGE", "5 Mo maximum.");
      buffer = Buffer.from(await file.arrayBuffer());
      filename = file.name;
      externalId = form.get("external_id");
      callbackUrl = form.get("callback_url");
    } else {
      const body = await readJsonLimited(request, MAX_JSON_BYTES);
      filename = body.filename || "cv.pdf";
      externalId = body.external_id;
      callbackUrl = body.callback_url;
      if (body.file_base64) {
        // Size checked on the string before decoding
        if (base64DecodedSize(body.file_base64) > MAX_CV_BYTES) return apiError(413, "FILE_TOO_LARGE", "5 Mo maximum.");
        buffer = Buffer.from(String(body.file_base64), "base64");
      } else if (body.file_url) {
        buffer = await fetchPublicFile(String(body.file_url));
        if (!body.filename) filename = decodeURIComponent(new URL(body.file_url).pathname.split("/").pop() || "cv.pdf");
      } else {
        return apiError(400, "MISSING_FILE", "Envoyez file (multipart), file_url ou file_base64.");
      }
    }
    // Decoded / downloaded file checked again
    if (!buffer?.length) return apiError(400, "EMPTY_FILE", "Fichier vide.");
    if (buffer.length > MAX_CV_BYTES) return apiError(413, "FILE_TOO_LARGE", "5 Mo maximum.");
    if (callbackUrl) await assertPublicHttpsUrl(String(callbackUrl));
  } catch (err) {
    if (err instanceof BodyTooLargeError) return apiError(413, "PAYLOAD_TOO_LARGE", "Requête trop volumineuse (un CV de 5 Mo maximum par appel).");
    return apiError(400, "INVALID_INPUT", err.message);
  }

  let result;
  try {
    result = await ingestCv(job, {
      buffer, filename: String(filename).slice(0, 200), provider: "api",
      externalApplicationId: externalId ? String(externalId).slice(0, 200) : null,
      externalRef: { api_key_id: auth.keyId, callback_url: callbackUrl ? String(callbackUrl) : null },
    });
  } catch (err) {
    return apiError(400, "INVALID_FILE", err.message);
  }

  if (!result.duplicate) {
    await audit({ jobId: id, cvId: result.id, actor: `api:${auth.keyId}`, action: "cvs_uploaded", detail: { count: 1, source: "api" } });
  }
  const run = job.sync_enabled ? await kickRun(id, `api:${auth.keyId}`) : "waiting_activation";
  return NextResponse.json({ data: { id: result.id, status: "pending", duplicate: result.duplicate, run } }, { status: result.duplicate ? 200 : 202 });
}
