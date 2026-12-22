import { NextResponse }     from "next/server";
import { getServerSession } from "next-auth";
import { authOptions }      from "@/lib/auth";
import { verifyState }      from "@/lib/integrations/crypto";
import { BASE_URL }         from "@/lib/integrations/store";
import { completeOAuth }    from "@/lib/integrations/zoho";

const page = (locale, qs) => `${BASE_URL}${locale && locale !== "fr" ? `/${locale}` : ""}/hr/dashboard/integrations?${qs}`;

// ── GET /api/integrations/zoho/callback — Zoho redirects here with ?code&accounts-server&state ──
export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const state = verifyState(params.get("state"));
  const session = await getServerSession(authOptions);

  // The state must have been issued to the user who is logged in now
  if (!state || !session?.user?.email || state.email !== session.user.email) {
    return NextResponse.redirect(page(state?.locale, "error=state"));
  }
  if (params.get("error") || !params.get("code")) {
    return NextResponse.redirect(page(state.locale, `error=${encodeURIComponent(params.get("error") || "denied")}`));
  }

  try {
    const integration = await completeOAuth(state.email, { code: params.get("code"), accountsServer: params.get("accounts-server"), language: state.locale });
    // First sync right away, in the background: only openings the recruiter turned on
    import("@/lib/integrations/index")
      .then((m) => m.syncOne(integration))
      .catch((err) => console.error("[zoho/callback] first sync:", err.message));
  } catch (err) {
    console.error("[zoho/callback]", err.message);
    return NextResponse.redirect(page(state.locale, "error=token"));
  }
  return NextResponse.redirect(page(state.locale, "connected=zoho_recruit"));
}
