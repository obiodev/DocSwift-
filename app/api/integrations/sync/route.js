import crypto from "crypto";
import { getServerSession } from "next-auth";
import { authOptions }   from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { json }          from "@/lib/integrations/http";
import { syncAll, syncOne } from "@/lib/integrations/index";

function isCron(request) {
  const secret = process.env.CRON_SECRET;
  const got = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return !!secret && got.length === secret.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(secret));
}

// ── POST /api/integrations/sync ──
// - Bearer CRON_SECRET: every connection (external cron)
// - logged-in user: "Synchroniser maintenant" for their own connections
export async function POST(request) {
  if (isCron(request)) return json({ results: await syncAll() });

  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) return json({ error: "AUTH_REQUIRED" }, 401);

  const { data } = await supabaseAdmin
    .from("hr_integrations").select("*").eq("user_email", email).neq("status", "disconnected");
  const results = [];
  for (const integration of data ?? []) {
    const result = await syncOne(integration);
    results.push({ provider: integration.provider, result: result ?? { busy: true } });
  }
  return json({ results });
}
