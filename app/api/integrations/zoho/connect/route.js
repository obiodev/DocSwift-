import { NextResponse }  from "next/server";
import { requireHrUser } from "@/lib/integrations/http";
import { signState }     from "@/lib/integrations/crypto";
import { authorizeUrl, isConfigured } from "@/lib/integrations/zoho";

// ── GET /api/integrations/zoho/connect — sends the recruiter to Zoho's consent screen ──
export async function GET(request) {
  const { email, error } = await requireHrUser();
  if (error) return error;
  if (!isConfigured()) return NextResponse.json({ error: "ZOHO_NOT_CONFIGURED" }, { status: 503 });

  const locale = new URL(request.url).searchParams.get("locale");
  const state = signState({ email, locale: ["en", "ar"].includes(locale) ? locale : "fr" });
  return NextResponse.redirect(authorizeUrl(state));
}
