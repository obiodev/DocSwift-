import { requireHrUser, json } from "@/lib/integrations/http";
import { revokeApiKey } from "@/lib/integrations/apiKeys";

export async function DELETE(request, { params }) {
  const { email, error } = await requireHrUser({ active: false });
  if (error) return error;
  const { keyId } = await params;
  await revokeApiKey(email, keyId);
  return json({ ok: true });
}
