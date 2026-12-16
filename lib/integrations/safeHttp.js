/**
 * Outgoing HTTPS requests to URLs supplied by customers (callbacks, file_url),
 * protected against SSRF:
 * - https only, no credentials in the URL;
 * - the IP is checked inside the socket's own DNS lookup, i.e. the address that
 *   is actually connected to (no gap between "validated" and "connected", so a
 *   DNS change in between — DNS rebinding — cannot reach a private address);
 * - IP literals are checked the same way;
 * - redirects are never followed here: callers decide (and re-check each hop);
 * - response bodies are size-capped while streaming.
 */
import https from "https";
import dns from "dns";
import net from "net";

const blocked = new net.BlockList();
// IPv4: "this" network, private, CGNAT, loopback, link-local, IETF, TEST-NETs,
// benchmarking, multicast, reserved, broadcast
for (const [a, p] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
]) blocked.addSubnet(a, p, "ipv4");
// IPv6: unspecified, loopback, NAT64, discard, documentation, 6to4, ULA, link-local,
// multicast. IPv4-mapped (::ffff:a.b.c.d) is NOT listed here: Node's BlockList
// would then match every IPv4 address; mapped addresses are refused in isPrivateIp.
for (const [a, p] of [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64],
  ["2001:db8::", 32], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8],
]) blocked.addSubnet(a, p, "ipv6");

/** True for any address that is not a public unicast address. */
export function isPrivateIp(ip) {
  const family = net.isIP(ip);
  if (family === 4) return blocked.check(ip, "ipv4");
  if (family === 6) {
    const v = ip.toLowerCase();
    // IPv4-mapped / IPv4-compatible forms (::ffff:a.b.c.d, ::ffff:7f00:1, ::a.b.c.d): never legitimate here
    if (v.startsWith("::ffff:") || /^::\d{1,3}(\.\d{1,3}){3}$/.test(v)) return true;
    return blocked.check(ip, "ipv6");
  }
  return true; // not an IP at all: refuse
}

export class UnsafeUrlError extends Error {}

/** Parses and checks the URL shape (protocol, credentials, IP literal). */
export function parsePublicHttpsUrl(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new UnsafeUrlError("URL invalide."); }
  if (url.protocol !== "https:") throw new UnsafeUrlError("Seules les URL https sont acceptées.");
  if (url.username || url.password) throw new UnsafeUrlError("URL non autorisée.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isPrivateIp(host)) throw new UnsafeUrlError("URL non autorisée.");
  return url;
}

// DNS lookup used by the socket itself: every resolved address must be public
function guardedLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err);
    if (!addresses?.length || addresses.some((a) => isPrivateIp(a.address))) {
      return callback(new UnsafeUrlError("URL non autorisée (adresse privée ou réservée)."));
    }
    if (options?.all) return callback(null, addresses);
    return callback(null, addresses[0].address, addresses[0].family);
  });
}

/** Resolves the host now and refuses private addresses (early, user-facing check). */
export async function assertPublicHttpsUrl(raw) {
  const url = parsePublicHttpsUrl(raw);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) return url;
  const addrs = await dns.promises.lookup(host, { all: true }).catch(() => []);
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new UnsafeUrlError("URL non autorisée.");
  return url;
}

/**
 * One HTTPS request, no redirect following. Resolves { status, headers, buffer }.
 * maxBytes caps the response body (the request is aborted past it).
 */
export function safeHttpsRequest(raw, { method = "GET", headers = {}, body = null, timeoutMs = 15_000, maxBytes = 1024 * 1024 } = {}) {
  const url = parsePublicHttpsUrl(raw);
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method, headers, lookup: guardedLookup, timeout: timeoutMs }, (res) => {
      const declared = Number(res.headers["content-length"]);
      if (Number.isFinite(declared) && declared > maxBytes) {
        res.destroy();
        return reject(Object.assign(new Error("Réponse trop volumineuse."), { code: "TOO_LARGE" }));
      }
      const chunks = [];
      let total = 0;
      res.on("data", (chunk) => {
        total += chunk.length;
        if (total > maxBytes) {
          res.destroy();
          return reject(Object.assign(new Error("Réponse trop volumineuse."), { code: "TOO_LARGE" }));
        }
        chunks.push(chunk);
      });
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buffer: Buffer.concat(chunks, total) }));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("Délai dépassé.")));
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}
