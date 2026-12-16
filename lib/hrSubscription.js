/**
 * Single source of truth for DocSwift HR (B2B) subscription access.
 * Reads from `hr_subscriptions` — never from `subscriptions` (Academic).
 * Import from here — never query hr_subscriptions or check plan/status inline.
 */
import { supabaseAdmin } from "./supabase.js";

export const HR_PLANS = {
  STARTER:  "starter",
  PRO:      "pro",
  BUSINESS: "business",
};

// Product rule (same as Academic, app/api/stripe/webhook): access stays open while
// Stripe retries a failed payment (past_due). When retries run out Stripe moves the
// subscription to canceled or unpaid, which the HR webhook stores as "canceled".
// This set drives isHrActive AND getHrQuotaStatus, so the dashboard, uploads,
// analyses, Zoho sync and the public API all follow the same rule.
export const HR_ACTIVE_STATUSES = new Set(["trialing", "active", "past_due"]);

/**
 * Monthly CV quota per plan. Internal keys stay starter/pro/business (they are
 * stored in Stripe metadata); the commercial names are Solo / Cabinet / Volume.
 * Stripe prices (EUR HT / month): Solo 49 · Cabinet 129 · Volume 290.
 */
export const HR_PLAN_QUOTAS = {
  [HR_PLANS.STARTER]:  300,
  [HR_PLANS.PRO]:      1500,
  [HR_PLANS.BUSINESS]: 5000,
};

export const HR_PLAN_LABELS = {
  [HR_PLANS.STARTER]:  "Solo",
  [HR_PLANS.PRO]:      "Cabinet",
  [HR_PLANS.BUSINESS]: "Volume",
};

/**
 * Returns the user's hr_subscriptions row, or null if they've never subscribed to HR.
 */
export async function getHrSubscription(email) {
  if (!supabaseAdmin || !email) return null;
  const { data } = await supabaseAdmin
    .from("hr_subscriptions")
    .select("*")
    .eq("user_email", email)
    .maybeSingle();
  return data ?? null;
}

/**
 * Returns true if the user has a usable HR subscription (trialing or active).
 */
export async function isHrActive(email) {
  const sub = await getHrSubscription(email);
  return !!sub && HR_ACTIVE_STATUSES.has(sub.status);
}

/**
 * Returns { active, plan, quota, used, remaining } for dashboard/quota checks.
 * `remaining` is null when there is no active subscription.
 */
export async function getHrQuotaStatus(email) {
  const sub = await getHrSubscription(email);
  const active = !!sub && HR_ACTIVE_STATUSES.has(sub.status);
  if (!sub) {
    return { active: false, plan: null, quota: 0, used: 0, remaining: null };
  }
  return {
    active,
    plan:      sub.plan,
    quota:     sub.cv_quota,
    used:      sub.cv_screened_this_month,
    remaining: active ? Math.max(sub.cv_quota - sub.cv_screened_this_month, 0) : null,
  };
}

/**
 * Atomically increments the monthly CV-screened counter via the hr_increment_cv_screened RPC.
 * Returns the new count, or null if the RPC failed.
 */
export async function incrementHrCvScreened(email, amount = 1) {
  if (!supabaseAdmin || !email) return null;
  const { data, error } = await supabaseAdmin.rpc("hr_increment_cv_screened", {
    p_user_email: email,
    p_amount:     amount,
  });
  if (error) {
    console.error("hr_increment_cv_screened error:", error);
    return null;
  }
  return data ?? null;
}
