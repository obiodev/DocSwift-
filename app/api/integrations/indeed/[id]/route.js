import { supabaseAdmin } from "@/lib/supabase";
import { json }          from "@/lib/integrations/http";
import { readBodyLimited, BodyTooLargeError } from "@/lib/bodyLimit";
import { PROVIDER, validSignature, receiveApplication } from "@/lib/integrations/indeed";

const MAX_BODY = 30 * 1024 * 1024; // CV + attachments in base64
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// ── POST /api/integrations/indeed/[id] — called by Indeed Apply for each application ──
// Logs what Indeed asks for: time, application id, endpoint, HTTP status.
export async function POST(request, { params }) {
  const { id } = await params;
  let applicationId = null;
  const reply = (status, error) => {
    console.info(`[indeed] ${Math.floor(Date.now() / 1000)} application=${applicationId ?? "-"} endpoint=${id} status=${status}${error ? ` ${error}` : ""}`);
    return json(error ? { error } : { ok: true }, status);
  };

  let raw;
  try {
    raw = await readBodyLimited(request, MAX_BODY);
  } catch (err) {
    return err instanceof BodyTooLargeError ? reply(413, "PAYLOAD_TOO_LARGE") : reply(400, "INVALID_BODY");
  }
  if (!validSignature(raw, request.headers.get("x-indeed-signature"))) return reply(401, "INVALID_SIGNATURE");

  let payload;
  try { payload = JSON.parse(raw.toString("utf8")); } catch { return reply(400, "INVALID_JSON"); }
  applicationId = String(payload?.id ?? "").replace(/[^\w-]/g, "").slice(0, 80) || null;

  if (!UUID.test(id)) return reply(404, "NOT_FOUND");
  try {
    const { data: integration, error } = await supabaseAdmin
      .from("hr_integrations").select("id, user_email, status").eq("id", id).eq("provider", PROVIDER).maybeSingle();
    if (error) throw new Error(error.message);
    if (!integration || integration.status === "disconnected") return reply(404, "NOT_FOUND");
    const status = await receiveApplication(integration, payload);
    return reply(status, { 400: "MISSING_FIELD", 409: "DUPLICATE" }[status]);
  } catch (err) {
    console.error("[indeed]", err.message);
    return reply(500, "SERVER_ERROR"); // Indeed retries
  }
}
