import { supabaseAdmin }  from "@/lib/supabase";
import { requireHrUser, json } from "@/lib/integrations/http";
import { getIntegration } from "@/lib/integrations/store";
import { normalizeCriteria } from "@/lib/hrCriteria";
import { syncOne, setScreening }        from "@/lib/integrations/index";
import { listJobOpenings, enableJobOpening, PROVIDER } from "@/lib/integrations/zoho";

async function connected(email) {
  const integration = await getIntegration(email, PROVIDER);
  return integration && integration.status !== "disconnected" && integration.secret_enc ? integration : null;
}

// ── GET /api/integrations/zoho/jobs — Zoho job openings + DocSwift link state ──
export async function GET() {
  const { email, error } = await requireHrUser();
  if (error) return error;
  const integration = await connected(email);
  if (!integration) return json({ error: "NOT_CONNECTED" }, 404);

  let openings;
  try {
    openings = await listJobOpenings(integration);
  } catch (err) {
    return json({ error: "ZOHO_ERROR", message: err.message }, 502);
  }
  const { data: linked } = await supabaseAdmin
    .from("hr_jobs").select("id, external_id, sync_enabled, cv_count, analyzed_count, last_synced_at, criteria")
    .eq("user_email", email).eq("source", PROVIDER);
  const byExt = new Map((linked ?? []).map((j) => [j.external_id, j]));

  return json(openings.map((o) => {
    const j = byExt.get(o.id);
    return { ...o, job: j ? { id: j.id, sync_enabled: j.sync_enabled, cv_count: j.cv_count, analyzed_count: j.analyzed_count, last_synced_at: j.last_synced_at, criteria_count: normalizeCriteria(j.criteria).length } : null };
  }));
}

// ── POST /api/integrations/zoho/jobs — { external_id, enabled, criteria?, language? } ──
export async function POST(request) {
  const { email, error } = await requireHrUser();
  if (error) return error;
  const integration = await connected(email);
  if (!integration) return json({ error: "NOT_CONNECTED" }, 404);

  const body = await request.json().catch(() => ({}));
  const externalId = String(body.external_id ?? "").replace(/[^\w-]/g, "").slice(0, 40);
  if (!externalId) return json({ error: "MISSING_EXTERNAL_ID" }, 400);

  if (body.enabled === false) {
    const { data: job } = await supabaseAdmin.from("hr_jobs").select("id")
      .eq("user_email", email).eq("source", PROVIDER).eq("external_id", externalId).maybeSingle();
    if (job) await setScreening(job, false, { actor: email });
    return json({ external_id: externalId, enabled: false });
  }

  try {
    const jobId = await enableJobOpening(email, integration, externalId, {
      criteria: normalizeCriteria(body.criteria),
      language: ["fr", "en", "ar"].includes(body.language) ? body.language : "fr",
    });
    // First import right away instead of waiting for the next tick
    syncOne(integration).catch((err) => console.error("[zoho/jobs] first sync:", err.message));
    return json({ external_id: externalId, enabled: true, job_id: jobId });
  } catch (err) {
    return json({ error: "ZOHO_ERROR", message: err.message }, 502);
  }
}
