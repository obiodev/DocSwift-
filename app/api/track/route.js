import { NextResponse } from "next/server";
import { CLIENT_EVENTS, isBot, recordEvent } from "@/lib/analyticsServer";

// Light per-instance throttle so a script cannot flood the table
const hits = new Map();
function throttled(key) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 60;
}

// ── POST /api/track — first-party, cookieless analytics beacon ──
export async function POST(request) {
  if (isBot(request)) return new NextResponse(null, { status: 204 });

  let body;
  try { body = JSON.parse(await request.text()); } catch { return new NextResponse(null, { status: 400 }); }

  const event = String(body?.event ?? "");
  if (!CLIENT_EVENTS.has(event)) return new NextResponse(null, { status: 400 });
  if (throttled(request.headers.get("user-agent") ?? "")) return new NextResponse(null, { status: 429 });

  const props = {};
  if (body.props && typeof body.props === "object") {
    for (const [k, v] of Object.entries(body.props).slice(0, 8)) {
      if (["string", "number", "boolean"].includes(typeof v)) props[String(k).slice(0, 30)] = typeof v === "string" ? v.slice(0, 80) : v;
    }
  }

  await recordEvent(request, {
    event,
    path:     typeof body.path === "string" ? body.path.split("?")[0] : null,
    referrer: typeof body.referrer === "string" ? body.referrer : null,
    utm:      body.utm && typeof body.utm === "object" ? body.utm : {},
    props,
  });
  return new NextResponse(null, { status: 204 });
}
