import { NextResponse }  from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { normalizeCriteria } from "@/lib/hrCriteria";
import { audit }         from "@/lib/hrStorage";
import { requireApiKey, apiError } from "@/lib/integrations/publicApi";

// ── GET /api/v1/jobs — the account's jobs ──
export async function GET(request) {
  const { auth, error } = await requireApiKey(request);
  if (error) return error;
  const { data } = await supabaseAdmin
    .from("hr_jobs").select("id, title, source, external_id, sync_enabled, cv_count, analyzed_count, status, created_at")
    .eq("user_email", auth.email).order("created_at", { ascending: false }).limit(100);
  return NextResponse.json({ data: data ?? [] });
}

// ── POST /api/v1/jobs — { title, description, criteria?, language?, external_id? } ──
// Screening stays off (sync_enabled: false) until the recruiter turns it on in DocSwift.
// With external_id, the call is idempotent: the existing job is returned.
export async function POST(request) {
  const { auth, error } = await requireApiKey(request);
  if (error) return error;
  const body = await request.json().catch(() => ({}));
  const title = String(body.title ?? "").trim().slice(0, 200);
  const description = String(body.description ?? "").trim().slice(0, 8000);
  if (!title || !description) return apiError(400, "MISSING_FIELDS", "title et description sont obligatoires.");
  const externalId = body.external_id ? String(body.external_id).slice(0, 100) : null;

  if (externalId) {
    const { data: existing } = await supabaseAdmin
      .from("hr_jobs").select("id, title, criteria, language, sync_enabled, created_at")
      .eq("user_email", auth.email).eq("source", "api").eq("external_id", externalId).maybeSingle();
    if (existing) return NextResponse.json({ data: existing, existing: true });
  }

  const criteria = normalizeCriteria(body.criteria);
  const { data, error: dbErr } = await supabaseAdmin.from("hr_jobs").insert({
    user_email: auth.email, title, description, criteria,
    language: ["fr", "en", "ar"].includes(body.language) ? body.language : "fr",
    source: "api", external_id: externalId,
  }).select("id, title, criteria, language, sync_enabled, created_at").single();
  if (dbErr) return apiError(500, "DB_ERROR", "Création impossible.");
  await audit({ jobId: data.id, actor: `api:${auth.keyId}`, action: "job_created", detail: { criteria, source: "api" } });
  return NextResponse.json({ data }, { status: 201 });
}
