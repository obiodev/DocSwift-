import { NextResponse }     from "next/server";
import { getServerSession } from "next-auth";
import { authOptions }      from "../auth.js";
import { isHrActive }       from "../hrSubscription.js";

/** Returns { email } or a NextResponse error for dashboard routes. */
export async function requireHrUser({ active = true } = {}) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  if (!email) return { error: NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401 }) };
  if (active && !(await isHrActive(email))) return { error: NextResponse.json({ error: "HR_SUBSCRIPTION_REQUIRED" }, { status: 403 }) };
  return { email };
}

export const json = (data, status = 200) => NextResponse.json(data, { status });
