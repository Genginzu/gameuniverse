import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { requestCoachPayout } from "@/lib/services/coaching/coachPaymentService";

/** POST /api/coaching/payments/payout — Request payout to coach's bank account */
export const POST = defineRoute(
  { auth: "required", rateLimit: "coachingPayout" },
  async ({ user }) => {
    const supabase = await createRouteHandlerClient();
    const result = await requestCoachPayout(supabase, user.id);

    if (!result.ok) {
      if (result.reason === "stripe_not_configured") {
        return NextResponse.json({ error: "Stripe not configured" }, { status: 400 });
      }
      return NextResponse.json({ error: "No funds available", available: 0 }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      amount: result.amount,
      currency: result.currency,
      arrivalDate: result.arrivalDate,
    });
  }
);
