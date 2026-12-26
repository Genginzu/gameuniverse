/** Stripe Connect (Express) account of a coach: status, account creation, onboarding link. */
import "server-only";

import { getStripe } from "@/lib/stripe";
import { logger } from "@/lib/logger";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type S = any;

export interface CoachStripeStatus {
  hasAccount: boolean;
  onboardingComplete: boolean;
  dashboardUrl: string | null;
}

/** Null when the player has no coach profile. */
export async function getCoachStripeStatus(
  supabase: S,
  playerId: string
): Promise<CoachStripeStatus | null> {
  const { data: coach } = await supabase
    .from("coach_profiles")
    .select("stripe_account_id, stripe_onboarding_complete")
    .eq("player_id", playerId)
    .single();

  if (!coach) return null;

  let dashboardUrl: string | null = null;
  if (coach.stripe_account_id && coach.stripe_onboarding_complete) {
    try {
      const loginLink = await getStripe().accounts.createLoginLink(coach.stripe_account_id);
      dashboardUrl = loginLink.url;
    } catch (err) {
      logger.error("Failed to create Stripe login link", { error: err });
    }
  }

  return {
    hasAccount: !!coach.stripe_account_id,
    onboardingComplete: coach.stripe_onboarding_complete,
    dashboardUrl,
  };
}

/** Null when the player has no coach profile. */
export async function getCoachStripeAccount(
  supabase: S,
  playerId: string
): Promise<{ id: string; stripe_account_id: string | null } | null> {
  const { data: coach } = await supabase
    .from("coach_profiles")
    .select("id, stripe_account_id, stripe_onboarding_complete")
    .eq("player_id", playerId)
    .single();
  return coach ?? null;
}

/** Creates the Express account of the coach and returns its id. */
export async function createCoachStripeAccount(
  coachProfileId: string,
  playerId: string
): Promise<string> {
  const account = await getStripe().accounts.create({
    type: "express",
    metadata: { coach_profile_id: coachProfileId, player_id: playerId },
  });
  return account.id;
}

/** stripe_account_id is server-only (trigger on coach_profiles): write it with the service role. */
export async function saveCoachStripeAccountId(
  admin: S,
  coachProfileId: string,
  accountId: string
): Promise<void> {
  await admin
    .from("coach_profiles")
    .update({ stripe_account_id: accountId })
    .eq("id", coachProfileId);
}

export async function createOnboardingLink(accountId: string): Promise<string> {
  const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const accountLink = await getStripe().accountLinks.create({
    account: accountId,
    refresh_url: `${origin}/coaching/settings?stripe=refresh`,
    return_url: `${origin}/coaching/settings?stripe=complete`,
    type: "account_onboarding",
  });
  return accountLink.url;
}
