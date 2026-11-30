/**
 * Returns a same-site relative path ("/hr/dashboard?plan=pro") or null.
 * Accepts absolute URLs on our own domain (NextAuth passes those) and strips
 * the origin. Rejects anything that could redirect off-site ("//evil.com",
 * "https://evil.com", "/\\evil.com", "javascript:").
 */
const OWN_HOSTS = new Set(["getdocswift.com", "www.getdocswift.com", "localhost"]);

export function safeRelativePath(raw) {
  if (typeof raw !== "string" || !raw || raw.length > 300) return null;
  let path = raw.trim();
  if (/^https?:\/\//i.test(path)) {
    try {
      const u = new URL(path);
      if (!OWN_HOSTS.has(u.hostname)) return null;
      path = u.pathname + u.search;
    } catch {
      return null;
    }
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  if (/[\s<>"']/.test(path)) return null;
  return path;
}
