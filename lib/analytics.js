/**
 * Browser-side analytics helper. Sends to our own /api/track (no cookie),
 * and also to Plausible when NEXT_PUBLIC_PLAUSIBLE_DOMAIN is configured.
 *
 *   track("plan_clicked", { plan: "pro" })
 */
function utm() {
  try {
    const q = new URLSearchParams(window.location.search);
    const stored = JSON.parse(sessionStorage.getItem("ds_utm") || "null");
    const fresh = { source: q.get("utm_source"), medium: q.get("utm_medium"), campaign: q.get("utm_campaign") };
    if (fresh.source || fresh.medium || fresh.campaign) {
      sessionStorage.setItem("ds_utm", JSON.stringify(fresh));
      return fresh;
    }
    return stored ?? {};
  } catch {
    return {};
  }
}

export function track(event, props = {}) {
  if (typeof window === "undefined") return;
  try {
    const payload = JSON.stringify({
      event,
      props,
      path: window.location.pathname,
      referrer: document.referrer || null,
      utm: utm(),
    });
    const sent = navigator.sendBeacon?.("/api/track", new Blob([payload], { type: "application/json" }));
    if (!sent) fetch("/api/track", { method: "POST", body: payload, keepalive: true, headers: { "Content-Type": "application/json" } }).catch(() => {});
  } catch {}
  try {
    if (event !== "pageview" && typeof window.plausible === "function") window.plausible(event, { props });
  } catch {}
}
