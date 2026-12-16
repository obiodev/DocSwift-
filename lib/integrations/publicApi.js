import { NextResponse }     from "next/server";
import { authenticateApiKey } from "./apiKeys.js";
import { isHrActive }       from "../hrSubscription.js";

export const apiError = (status, code, message) =>
  NextResponse.json({ error: { code, message } }, { status });

/** Authenticates a public API call. Returns { auth } or { error }. */
export async function requireApiKey(request) {
  const auth = await authenticateApiKey(request);
  if (!auth) return { error: apiError(401, "UNAUTHORIZED", "Clé API manquante ou invalide (Authorization: Bearer dsk_live_...).") };
  if (!(await isHrActive(auth.email))) return { error: apiError(402, "SUBSCRIPTION_REQUIRED", "Abonnement DocSwift HR inactif.") };
  return { auth };
}
