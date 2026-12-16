/**
 * Reads a request body with a hard size cap, counting the bytes actually
 * received (Content-Length can be absent with chunked uploads, or lie).
 * Stops reading as soon as the cap is exceeded, so an oversized upload never
 * sits whole in memory.
 */
export class BodyTooLargeError extends Error {
  constructor(limit) {
    super(`Request body exceeds ${limit} bytes`);
    this.code = "PAYLOAD_TOO_LARGE";
    this.limit = limit;
  }
}

export async function readBodyLimited(request, maxBytes) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new BodyTooLargeError(maxBytes);
  if (!request.body) return Buffer.alloc(0);

  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new BodyTooLargeError(maxBytes);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)), total);
}

/** multipart/form-data parsed from a size-capped body. */
export async function readFormDataLimited(request, maxBytes) {
  const buffer = await readBodyLimited(request, maxBytes);
  const contentType = request.headers.get("content-type") || "";
  return new Response(buffer, { headers: { "content-type": contentType } }).formData();
}

/** JSON parsed from a size-capped body. Returns {} on invalid JSON. */
export async function readJsonLimited(request, maxBytes) {
  const buffer = await readBodyLimited(request, maxBytes);
  try { return JSON.parse(buffer.toString("utf8") || "{}"); } catch { return {}; }
}

/** Decoded size of a base64 string, computed without decoding it. */
export function base64DecodedSize(str) {
  const s = String(str).replace(/\s/g, "");
  const padding = s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0;
  return Math.floor((s.length * 3) / 4) - padding;
}
