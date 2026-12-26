/** Coach payment history and payout of the connected Stripe account's available balance. */
import "server-only";

import { getStripe } from "@/lib/stripe";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type S = any;

export type PayoutOutcome =
  | { ok: true; amount: number; currency: string; arrivalDate: number }
  | { ok: false; reason: "stripe_not_configured" | "no_funds" };

/** Paid sessions of the coach, newest first, with the student's username. */
export async function listCoachPayments(
  supabase: S,
  coachId: string,
  page: number,
  limit: number
) {
  const offset = (page - 1) * limit;

  const { data: sessions, count } = await supabase
    .from("coaching_sessions")
    .select(
      "id, status, scheduled_at, duration_minutes, payment_amount, payment_status, platform_fee, coach_payout, student_id, created_at",
      { count: "exact" }
    )
    .eq("coach_id", coachId)
    .eq("payment_status", "paid")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  const studentIds = [...new Set((sessions || []).map((s: S) => s.student_id))];
  const profileMap = new Map<string, string>();
  if (studentIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username")
      .in("id", studentIds);
    for (const p of profiles || []) profileMap.set(p.id, p.username);
  }

  const payments = (sessions || []).map((s: S) => ({
    id: s.id,
    date: s.created_at,
    scheduledAt: s.scheduled_at,
    durationMinutes: s.duration_minutes,
    status: s.status,
    amount: s.payment_amount,
    platformFee: s.platform_fee,
    coachPayout: s.coach_payout,
    studentUsername: profileMap.get(s.student_id) || "?",
  }));

  return { payments, total: (count ?? 0) as number };
}

/** Pays out the whole available balance of the player's onboarded Stripe account. */
export async function requestCoachPayout(supabase: S, playerId: string): Promise<PayoutOutcome> {
  const { data: coach } = await supabase
    .from("coach_profiles")
    .select("id, stripe_account_id, stripe_onboarding_complete")
    .eq("player_id", playerId)
    .single();

  if (!coach?.stripe_account_id || !coach.stripe_onboarding_complete) {
    return { ok: false, reason: "stripe_not_configured" };
  }

  const stripe = getStripe();

  const balance = await stripe.balance.retrieve(undefined, {
    stripeAccount: coach.stripe_account_id,
  });
  const available = balance.available.reduce((sum, b) => sum + b.amount, 0);

  if (available <= 0) return { ok: false, reason: "no_funds" };

  const payout = await stripe.payouts.create(
    { amount: available, currency: balance.available[0].currency },
    { stripeAccount: coach.stripe_account_id }
  );

  return {
    ok: true,
    amount: payout.amount / 100,
    currency: payout.currency,
    arrivalDate: payout.arrival_date,
  };
}
