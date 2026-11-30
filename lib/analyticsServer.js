/**
 * First-party analytics, server side. No cookie and no third party:
 * the visitor id is a salted hash of IP + user agent that changes every day,
 * so it counts unique visitors without being able to follow anyone.
 */
import crypto from "crypto";
import { supabaseAdmin } from "./supabase.js";
import { getClientIp } from "./clientIp.js";

// Funnel events accepted from the browser. Server-only events are added by trackServer().
export const CLIENT_EVENTS = new Set([
  "pageview",
  "trial_started",       // free trial screening launched
  "trial_completed",
  "lead_submitted",      // email left on the trial results
  "plan_clicked",        // click on a plan button
  "signup_submitted",    // email/password sign-up form sent
  "google_clicked",      // "Continue with Google"
  "demo_played",
]);

const BOT_RE = /bot|crawl|spider|slurp|preview|lighthouse|headless|monitor|curl|wget|python|axios|node-fetch/i;

function visitorHash(ip, ua) {
  const day  = new Date().toISOString().slice(0, 10);
  const salt = process.env.NEXTAUTH_SECRET ?? "docswift";
  return crypto.createHash("sha256").update(`${salt}|${day}|${ip}|${ua}`).digest("hex").slice(0, 16);
}

function device(ua) {
  if (/ipad|tablet/i.test(ua)) return "tablet";
  if (/mobi|android|iphone/i.test(ua)) return "mobile";
  return "desktop";
}

const clip = (v, n) => (v == null || v === "" ? null : String(v).slice(0, n));

// Returns from sign-in or payment pages are not traffic sources
const INTERNAL_REF = /(^|\.)getdocswift\.com$|^accounts\.google\.|(^|\.)stripe\.com$|^localhost$/;

function refHost(ref) {
  try {
    const host = ref ? new URL(ref).hostname.replace(/^www\./, "") : null;
    return host && !INTERNAL_REF.test(host) ? host : null;
  } catch { return null; }
}

export function isBot(request) {
  return BOT_RE.test(request.headers.get("user-agent") ?? "");
}

/** Records an event. Never throws: analytics must not break the product. */
export async function recordEvent(request, { event, path = null, referrer = null, utm = {}, props = {} }) {
  try {
    if (!supabaseAdmin) return;
    const ua = request?.headers.get("user-agent") ?? "";
    const ip = request ? getClientIp(request) : "server";
    const host = refHost(referrer);
    await supabaseAdmin.from("analytics_events").insert({
      event:        clip(event, 40),
      path:         clip(path, 200),
      referrer:     clip(host, 120),
      utm_source:   clip(utm.source, 80),
      utm_medium:   clip(utm.medium, 80),
      utm_campaign: clip(utm.campaign, 80),
      country:      clip(request?.headers.get("cf-ipcountry") ?? request?.headers.get("x-vercel-ip-country"), 4),
      device:       request ? device(ua) : null,
      visitor:      request ? visitorHash(ip, ua) : null,
      props,
    });
  } catch (err) {
    console.error("[analytics]", err?.message);
  }
}

/** Server-side funnel events (checkout opened, subscription created). */
export function trackServer(event, props = {}, request = null) {
  return recordEvent(request, { event, props });
}
