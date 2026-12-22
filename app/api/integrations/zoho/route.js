import { requireHrUser, json } from "@/lib/integrations/http";
import { getIntegration, saveIntegration } from "@/lib/integrations/store";
import { disconnect, resetWritebacks, PROVIDER, DEFAULT_FIELDS } from "@/lib/integrations/zoho";

// ── DELETE /api/integrations/zoho — revokes the token and stops every sync ──
export async function DELETE() {
  const { email, error } = await requireHrUser({ active: false });
  if (error) return error;
  await disconnect(email);
  return json({ ok: true });
}

// ── PATCH /api/integrations/zoho — API names of the custom fields to fill ──
// body: { fields: { score, status, summary, link } } — empty string = don't write it
// or   { auto_enable: boolean } — opt in to screening every open job opening (off by default)
export async function PATCH(request) {
  const { email, error } = await requireHrUser();
  if (error) return error;
  const integration = await getIntegration(email, PROVIDER);
  if (!integration || integration.status === "disconnected") return json({ error: "NOT_CONNECTED" }, 404);

  const body = await request.json().catch(() => ({}));
  // Auto mode only: { auto_enable: boolean }
  if (typeof body.auto_enable === "boolean" && !body.fields) {
    await saveIntegration(email, PROVIDER, { config: { ...integration.config, auto_screen: body.auto_enable }, status: integration.status });
    return json({ auto_enable: body.auto_enable });
  }
  const fields = {};
  for (const k of Object.keys(DEFAULT_FIELDS)) {
    const v = String(body.fields?.[k] ?? DEFAULT_FIELDS[k]).trim();
    if (v && !/^[A-Za-z][A-Za-z0-9_]{0,99}$/.test(v)) return json({ error: "INVALID_FIELD", field: k }, 400);
    fields[k] = v;
  }
  await saveIntegration(email, PROVIDER, { config: { ...integration.config, fields }, status: integration.status });
  // New field names may fix the earlier failures: retry them (bounded attempts)
  const retried = await resetWritebacks(email);
  return json({ fields, retried });
}
