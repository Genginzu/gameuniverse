import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, notFound } from "@/lib/api/route";
import {
  createCoachStripeAccount,
  createOnboardingLink,
  getCoachStripeAccount,
  getCoachStripeStatus,
  saveCoachStripeAccountId,
} from "@/lib/services/coaching/coachStripeConnectService";

/** GET — Get Stripe Connect status for the current coach */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();
  const status = await getCoachStripeStatus(supabase, user.id);
  if (!status) throw notFound("Coach profile not found");
  return NextResponse.json(status);
});

/** POST — Create or resume Stripe Connect onboarding for the current coach */
export const POST = defineRoute(
  { auth: "required", rateLimit: "coachingPayout" },
  async ({ user }) => {
    const supabase = await createRouteHandlerClient();

    const coach = await getCoachStripeAccount(supabase, user.id);
    if (!coach) throw notFound("Coach profile not found");

    let accountId = coach.stripe_account_id;
    if (!accountId) {
      accountId = await createCoachStripeAccount(coach.id, user.id);
      await saveCoachStripeAccountId(getSupabaseAdmin(), coach.id, accountId);
    }

    const url = await createOnboardingLink(accountId);
    return NextResponse.json({ url });
  }
);
