import { NextResponse }     from "next/server";
import { getServerSession } from "next-auth";
import { authOptions }      from "@/lib/auth";
import { supabaseAdmin }    from "@/lib/supabase";

const FUNNEL = ["pageview_hr", "trial_started", "trial_completed", "lead_submitted", "plan_clicked", "checkout_opened", "subscription_created"];

// ── GET /api/admin/analytics?days=30 — visits and funnel, admin only ──
export async function GET(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !process.env.ADMIN_EMAIL || session.user.email !== process.env.ADMIN_EMAIL) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const days  = Math.min(Math.max(Number(new URL(request.url).searchParams.get("days")) || 30, 1), 365);
  const since = new Date(Date.now() - days * 86400_000).toISOString();

  // Paginate: Supabase caps a select at 1000 rows
  const rows = [];
  for (let from = 0; from < 200_000; from += 1000) {
    const { data, error } = await supabaseAdmin
      .from("analytics_events")
      .select("created_at, event, path, referrer, utm_source, country, device, visitor")
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .range(from, from + 999);
    if (error) return NextResponse.json({ error: "DB_ERROR", detail: error.message }, { status: 500 });
    rows.push(...data);
    if (data.length < 1000) break;
  }

  const views    = rows.filter((r) => r.event === "pageview");
  const isHrPath = (p) => /^\/(en\/|ar\/)?hr(\/|$)/.test(p ?? "");
  const count    = (arr, key) => Object.entries(arr.reduce((m, r) => { const k = r[key] ?? (key === "referrer" ? "(accès direct)" : "(inconnu)"); m[k] = (m[k] ?? 0) + 1; return m; }, {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 15).map(([name, n]) => ({ name, n }));

  const daily = {};
  for (const v of views) {
    const d = v.created_at.slice(0, 10);
    daily[d] ??= { date: d, views: 0, visitors: new Set() };
    daily[d].views++;
    daily[d].visitors.add(v.visitor);
  }

  // Funnel: unique visitors per step (visitor ids rotate daily, so this is an approximation)
  const uniq = (pred) => new Set(rows.filter(pred).map((r) => `${r.created_at.slice(0, 10)}|${r.visitor}`)).size;
  const funnel = FUNNEL.map((step) => ({
    step,
    visitors: step === "pageview_hr" ? uniq((r) => r.event === "pageview" && isHrPath(r.path)) : uniq((r) => r.event === step),
    events:   step === "pageview_hr" ? views.filter((r) => isHrPath(r.path)).length : rows.filter((r) => r.event === step).length,
  }));

  return NextResponse.json({
    days,
    totals: {
      pageviews: views.length,
      visitors:  new Set(views.map((v) => `${v.created_at.slice(0, 10)}|${v.visitor}`)).size,
    },
    daily: Object.values(daily).map((d) => ({ date: d.date, views: d.views, visitors: d.visitors.size })),
    funnel,
    topPages:     count(views, "path"),
    topReferrers: count(views, "referrer"),
    topSources:   count(views.filter((v) => v.utm_source), "utm_source"),
    countries:    count(views, "country"),
    devices:      count(views, "device"),
  });
}
