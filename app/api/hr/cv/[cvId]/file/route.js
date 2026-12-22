import { supabaseAdmin } from "@/lib/supabase";
import { requireHrUser, json } from "@/lib/integrations/http";
import { audit, downloadCv, ACCEPTED_TYPES } from "@/lib/hrStorage";
import { sniffMime }     from "@/lib/integrations/store";
import { fetchCandidateCv, PROVIDER as ZOHO } from "@/lib/integrations/zoho";

// ── GET /api/hr/cv/[cvId]/file — downloads the candidate's CV ──
// From our private storage, or from Zoho Recruit for imported candidates.
export async function GET(request, { params }) {
  const { email, error } = await requireHrUser({ active: false });
  if (error) return error;
  const { cvId } = await params;

  const { data: cv } = await supabaseAdmin
    .from("hr_cv_analyses")
    .select("id, job_id, filename, storage_path, external_provider, external_candidate_id, external_ref")
    .eq("id", cvId).maybeSingle();
  if (!cv) return json({ error: "CV_NOT_FOUND" }, 404);
  const { data: job } = await supabaseAdmin.from("hr_jobs").select("user_email").eq("id", cv.job_id).maybeSingle();
  if (job?.user_email !== email) return json({ error: "FORBIDDEN" }, 403);

  let buffer = null;
  try {
    if (cv.storage_path) buffer = await downloadCv(cv.storage_path);
    else if (cv.external_provider === ZOHO && cv.external_candidate_id) buffer = await fetchCandidateCv(email, cv);
  } catch (err) {
    console.error(`[hr/cv-file] ${cvId}:`, err.message);
    return json({ error: err.auth ? "ZOHO_DISCONNECTED" : "DOWNLOAD_FAILED" }, 502);
  }
  if (!buffer) return json({ error: "FILE_NOT_KEPT" }, 410);

  const mime = sniffMime(buffer, cv.filename) ?? "application/octet-stream";
  const ext = ACCEPTED_TYPES[mime];
  const base = cv.filename.replace(/\.(pdf|docx)$/i, "").replace(/[\\/:*?"<>|\r\n]+/g, " ").trim() || "cv";
  const name = ext ? `${base}.${ext}` : base;
  await audit({ jobId: cv.job_id, cvId, actor: email, action: "cv_downloaded" });

  return new Response(buffer, {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()]/g, escape)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
