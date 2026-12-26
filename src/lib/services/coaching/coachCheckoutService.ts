/** Stripe Checkout for a coaching session: payable-state checks, checkout creation, amounts. */
import "server-only";

import { getStripe, PLATFORM_FEE_RATE } from "@/lib/stripe";
import { isPayableSession } from "@/lib/services/coaching-lifecycle";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type S = any;

type CoachTier = { price_amount: number; price_currency: string | null; session_type: string };

export interface CheckoutContext {
  amount: number;
  stripeAccountId: string;
  pricing: CoachTier | null;
}

export type CheckoutContextOutcome =
  | { ok: true; context: CheckoutContext }
  | {
      ok: false;
      reason: "not_found" | "forbidden" | "not_payable" | "stripe_not_ready" | "no_price";
    };

/**
 * Load the pricing tier of a session, only if it belongs to the session's coach.
 * Guards legacy rows booked before the coaching_sessions trigger existed.
 */
async function fetchCoachTier(
  supabase: S,
  pricingId: string | null,
  coachId: string
): Promise<CoachTier | null> {
  if (!pricingId) return null;
  const { data } = await supabase
    .from("coach_pricing")
    .select("price_amount, price_currency, session_type, coach_games!inner(coach_id)")
    .eq("id", pricingId)
    .eq("coach_games.coach_id", coachId)
    .maybeSingle();
  return data ?? null;
}

/** Ownership, payable state, coach Stripe onboarding and price of the session. */
export async function loadCheckoutContext(
  supabase: S,
  studentId: string,
  sessionId: unknown
): Promise<CheckoutContextOutcome> {
  const { data: session } = await supabase
    .from("coaching_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (!session) return { ok: false, reason: "not_found" };
  if (session.student_id !== studentId) return { ok: false, reason: "forbidden" };
  if (!isPayableSession({ status: session.status, paymentStatus: session.payment_status }))
    return { ok: false, reason: "not_payable" };

  const { data: coach } = await supabase
    .from("coach_profiles")
    .select("stripe_account_id, stripe_onboarding_complete")
    .eq("id", session.coach_id)
    .single();

  if (!coach?.stripe_account_id || !coach.stripe_onboarding_complete) {
    return { ok: false, reason: "stripe_not_ready" };
  }

  const pricing = await fetchCoachTier(supabase, session.pricing_id, session.coach_id);
  const amount: number | null = session.payment_amount ?? pricing?.price_amount ?? null;
  if (!amount || amount <= 0) return { ok: false, reason: "no_price" };

  return { ok: true, context: { amount, stripeAccountId: coach.stripe_account_id, pricing } };
}

/** Creates the Checkout Session; the platform fee goes to the platform, the rest to the coach. */
export async function createSessionCheckout(sessionId: unknown, context: CheckoutContext) {
  const { amount, stripeAccountId, pricing } = context;
  const amountCents = Math.round(amount * 100);
  const feeCents = Math.round(amountCents * PLATFORM_FEE_RATE);

  const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const stripe = getStripe();

  return stripe.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: pricing?.price_currency?.toLowerCase() || "eur",
          product_data: { name: `Coaching session — ${pricing?.session_type || "session"}` },
          unit_amount: amountCents,
        },
        quantity: 1,
      },
    ],
    payment_intent_data: {
      application_fee_amount: feeCents,
      transfer_data: { destination: stripeAccountId },
      metadata: { coaching_session_id: sessionId as string },
    },
    metadata: { coaching_session_id: sessionId as string },
    success_url: `${origin}/coaching/sessions?payment=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/coaching/sessions?payment=cancelled`,
  });
}

/**
 * Payment columns are server-only (trigger on coaching_sessions): write them with the
 * service role once ownership and state have been checked, and only while still pending.
 */
export async function recordCheckoutAmounts(admin: S, sessionId: unknown, amount: number) {
  await admin
    .from("coaching_sessions")
    .update({
      payment_amount: amount,
      platform_fee: amount * PLATFORM_FEE_RATE,
      coach_payout: amount * (1 - PLATFORM_FEE_RATE),
    })
    .eq("id", sessionId)
    .eq("payment_status", "pending");
}
