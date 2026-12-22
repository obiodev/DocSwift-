import { requireHrUser, json } from "@/lib/integrations/http";
import { getIntegration, saveIntegration, markIntegration } from "@/lib/integrations/store";
import { PROVIDER, isConfigured, postUrl } from "@/lib/integrations/indeed";

// ── POST /api/integrations/indeed — opens the account's Indeed reception URL ──
export async function POST() {
  const { email, error } = await requireHrUser();
  if (error) return error;
  if (!isConfigured()) return json({ error: "NOT_CONFIGURED" }, 503);
  const integration = await saveIntegration(email, PROVIDER, { config: {} });
  return json({ post_url: postUrl(integration.id) });
}

// ── DELETE /api/integrations/indeed — stops receiving applications ──
export async function DELETE() {
  const { email, error } = await requireHrUser({ active: false });
  if (error) return error;
  const integration = await getIntegration(email, PROVIDER);
  if (integration) await markIntegration(integration.id, { status: "disconnected" });
  return json({ ok: true });
}
