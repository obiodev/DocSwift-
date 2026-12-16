import { NextResponse }  from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { requireApiKey, apiError } from "@/lib/integrations/publicApi";
import { resultPayload } from "@/lib/integrations/apiKeys";

// ── GET /api/v1/cvs/{id} — result of one CV (for polling when there is no callback) ──
export async function GET(request, { params }) {
  const { auth, error } = await requireApiKey(request);
  if (error) return error;
  const { id } = await params;

  const { data: cv } = await supabaseAdmin
    .from("hr_cv_analyses")
    .select("id, job_id, filename, status, score, summary, strengths, weaknesses, criteria_results, decision, error_msg, external_application_id")
    .eq("id", id).maybeSingle();
  if (!cv) return apiError(404, "CV_NOT_FOUND", "CV introuvable.");
  const { data: job } = await supabaseAdmin.from("hr_jobs").select("id, title, user_email").eq("id", cv.job_id).maybeSingle();
  if (job?.user_email !== auth.email) return apiError(404, "CV_NOT_FOUND", "CV introuvable.");

  return NextResponse.json({ data: resultPayload(cv, job) });
}
