import { supabaseAdmin } from "@/lib/supabase";
import { requireHrUser, json } from "@/lib/integrations/http";
import { setScreening }  from "@/lib/integrations/index";

// ── POST /api/hr/[id]/screening — turns screening of the received CVs on or off ──
// body: { enabled: boolean, description?: string }
export async function POST(request, { params }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  if (typeof body.enabled !== "boolean") return json({ error: "INVALID_INPUT" }, 400);
  // Turning it off must stay possible without a subscription
  const { email, error } = await requireHrUser({ active: body.enabled });
  if (error) return error;

  const { data: job } = await supabaseAdmin
    .from("hr_jobs").select("id, user_email, title, description, criteria, language, source").eq("id", id).maybeSingle();
  if (!job) return json({ error: "JOB_NOT_FOUND" }, 404);
  if (job.user_email !== email) return json({ error: "FORBIDDEN" }, 403);

  try {
    const result = await setScreening(job, body.enabled, { description: body.description, actor: email });
    return json(result, result.error ? 400 : 200);
  } catch (err) {
    console.error("[hr/screening]", err.message);
    return json({ error: "SERVER_ERROR" }, 500);
  }
}
