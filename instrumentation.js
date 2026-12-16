/**
 * Runs once when the Node server starts. Schedules the integrations sync
 * (Zoho Recruit polling, write-back retries) inside the long-lived server.
 * Disable with INTEGRATIONS_SYNC=off (e.g. when an external cron calls
 * POST /api/integrations/sync with CRON_SECRET instead).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.INTEGRATIONS_SYNC === "off") return;
  if (process.env.NODE_ENV !== "production" && process.env.INTEGRATIONS_SYNC !== "on") return;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.INTEGRATIONS_ENCRYPTION_KEY) return;

  const minutes = Math.max(2, Number(process.env.INTEGRATIONS_SYNC_MINUTES) || 10);
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const { syncAll } = await import("./lib/integrations/index.js");
      await syncAll();
    } catch (err) {
      console.error("[integrations] sync tick:", err.message);
    } finally {
      running = false;
    }
  };
  setTimeout(tick, 60_000);              // let the server warm up first
  setInterval(tick, minutes * 60_000).unref?.();
  console.info(`[integrations] sync scheduled every ${minutes} min`);
}
