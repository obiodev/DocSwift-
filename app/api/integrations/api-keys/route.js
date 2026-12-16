import { requireHrUser, json } from "@/lib/integrations/http";
import { createApiKey, listApiKeys } from "@/lib/integrations/apiKeys";

export async function GET() {
  const { email, error } = await requireHrUser({ active: false });
  if (error) return error;
  return json(await listApiKeys(email));
}

// ── POST /api/integrations/api-keys — the key and signing secret are shown only once ──
export async function POST(request) {
  const { email, error } = await requireHrUser();
  if (error) return error;
  const body = await request.json().catch(() => ({}));
  try {
    return json(await createApiKey(email, body.label), 201);
  } catch (err) {
    if (err.code === "MAX_KEYS") return json({ error: "MAX_KEYS" }, 400);
    console.error("[api-keys]", err.message);
    return json({ error: "SERVER_ERROR" }, 500);
  }
}
