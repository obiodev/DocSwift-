import { NextResponse }     from "next/server";
import Stripe               from "stripe";
import { getServerSession } from "next-auth";
import { authOptions }      from "@/lib/auth";

// Prix Stripe (Academic Pro) — configurés uniquement par variables d'environnement.
// Pas d'identifiant codé en dur : un prix manquant doit se voir, pas facturer un ancien prix.
const PRICE_ENV = {
  regular: "STRIPE_PRICE_ID",
  promo:   "STRIPE_PRICE_ID_PROMO",
};

export async function POST(request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  if (!process.env.STRIPE_SECRET_KEY) {
    return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  }

  let affiliateCode = null;
  let plan = "regular";
  try {
    const body = await request.json().catch(() => ({}));
    affiliateCode = body.affiliateCode ?? null;
    plan = body.plan === "promo" ? "promo" : "regular";
  } catch { /* no body */ }

  const priceId = process.env[PRICE_ENV[plan]];
  if (!priceId || !/^price_[A-Za-z0-9]+$/.test(priceId)) {
    console.error(`[stripe/checkout] ${PRICE_ENV[plan]} is not configured`);
    return NextResponse.json({
      error:   "PRICE_NOT_CONFIGURED",
      message: "Le paiement est momentanément indisponible (configuration du prix manquante). Réessayez plus tard.",
    }, { status: 500 });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

  const metadata = { userEmail: session.user.email };
  if (affiliateCode) metadata.affiliateCode = affiliateCode;

  const baseUrl = process.env.NEXTAUTH_URL ?? "https://getdocswift.com";

  const checkoutSession = await stripe.checkout.sessions.create({
    mode:                 "subscription",
    payment_method_types: ["card"],
    customer_email:       session.user.email,
    line_items:           [{ price: priceId, quantity: 1 }],
    success_url:          `${baseUrl}/tools?upgraded=1`,
    cancel_url:           `${baseUrl}/`,
    subscription_data: {
      trial_period_days: 7,
      metadata,
    },
    metadata,
  });

  return NextResponse.json({ url: checkoutSession.url });
}
