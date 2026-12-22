import { supabaseAdmin }  from "@/lib/supabase";
import { requireHrUser, json } from "@/lib/integrations/http";
import { isConfigured, DEFAULT_FIELDS } from "@/lib/integrations/zoho";
import { isConfigured as indeedConfigured, postUrl } from "@/lib/integrations/indeed";
import { listApiKeys }    from "@/lib/integrations/apiKeys";

// ── GET /api/integrations — the user's connections (never any secret) ──
export async function GET() {
  const { email, error } = await requireHrUser({ active: false });
  if (error) return error;

  const { data: rows } = await supabaseAdmin
    .from("hr_integrations")
    .select("id, provider, status, config, last_sync_at, last_error, created_at")
    .eq("user_email", email);

  const connections = (rows ?? []).map((r) => ({
    provider: r.provider,
    status: r.status,
    last_sync_at: r.last_sync_at,
    last_error: r.last_error,
    connected_at: r.created_at,
    fields: r.provider === "zoho_recruit" ? { ...DEFAULT_FIELDS, ...(r.config?.fields ?? {}) } : undefined,
    host: r.config?.recruit_host ?? null,
    auto_enable: r.provider === "zoho_recruit" ? r.config?.auto_screen === true : undefined,
    post_url: r.provider === "indeed" && r.status !== "disconnected" ? postUrl(r.id) : undefined,
  }));

  return json({
    connections,
    api_keys: await listApiKeys(email),
    available: { zoho_recruit: isConfigured(), indeed: indeedConfigured() },
  });
}
