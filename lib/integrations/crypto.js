/**
 * Secrets of third-party connections (refresh tokens, API keys) are stored
 * encrypted with AES-256-GCM. Key: INTEGRATIONS_ENCRYPTION_KEY, 32 bytes in
 * base64 (openssl rand -base64 32). Never log decrypted values.
 */
import crypto from "crypto";

function key() {
  const raw = process.env.INTEGRATIONS_ENCRYPTION_KEY;
  if (!raw) throw new Error("INTEGRATIONS_ENCRYPTION_KEY is not set");
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) throw new Error("INTEGRATIONS_ENCRYPTION_KEY must be 32 bytes (base64)");
  return buf;
}

export function encryptSecret(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}

export function decryptSecret(payload) {
  const [v, iv, tag, enc] = String(payload || "").split(".");
  if (v !== "v1" || !iv || !tag || !enc) throw new Error("Invalid secret payload");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(enc, "base64")), decipher.final()]).toString("utf8");
}

export const sha256 = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");

export function randomToken(bytes = 24) {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function hmac(secret, body) {
  return crypto.createHmac("sha256", secret).update(body).digest("hex");
}

/** Signed, expiring value for OAuth `state` (CSRF protection). */
export function signState(data, ttlMs = 10 * 60 * 1000) {
  const body = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + ttlMs })).toString("base64url");
  const secret = process.env.NEXTAUTH_SECRET || process.env.INTEGRATIONS_ENCRYPTION_KEY;
  return `${body}.${hmac(secret, body)}`;
}

export function verifyState(state) {
  const [body, sig] = String(state || "").split(".");
  if (!body || !sig) return null;
  const secret = process.env.NEXTAUTH_SECRET || process.env.INTEGRATIONS_ENCRYPTION_KEY;
  const expected = hmac(secret, body);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  return data.exp > Date.now() ? data : null;
}
