import { NextResponse }      from "next/server";
import { supabaseAdmin }    from "@/lib/supabase";
import { sendWelcomeEmail } from "@/lib/email";
import { safeRelativePath } from "@/lib/safePath";

export async function GET(request) {
  const url    = new URL(request.url);
  const token  = url.searchParams.get("token") ?? "";
  const base   = process.env.NEXTAUTH_URL ?? url.origin;
  const locale = ["en", "ar"].includes(url.searchParams.get("l")) ? url.searchParams.get("l") : "fr";
  // Where the visitor was heading before signing up (e.g. /hr/dashboard?plan=pro)
  const cb     = safeRelativePath(url.searchParams.get("cb"));
  const signin = (verified) =>
    `${base}${locale === "fr" ? "" : `/${locale}`}/auth/signin?verified=${verified}${cb ? `&callbackUrl=${encodeURIComponent(cb)}` : ""}`;
  const fail   = NextResponse.redirect(signin(0));

  if (!/^[a-f0-9]{64}$/.test(token)) return fail;

  const { data: user } = await supabaseAdmin
    .from("users")
    .select("id, email, name, verify_expires")
    .eq("verify_token", token)
    .maybeSingle();

  if (!user || !user.verify_expires || new Date(user.verify_expires) < new Date()) return fail;

  const { error } = await supabaseAdmin
    .from("users")
    .update({ email_verified: true, verify_token: null, verify_expires: null })
    .eq("id", user.id);

  if (error) {
    console.error("[verify] update error:", error);
    return fail;
  }

  sendWelcomeEmail({ email: user.email, name: user.name }).catch(() => {});
  return NextResponse.redirect(signin(1));
}
