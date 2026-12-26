import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { conflict, defineRoute, forbidden, notFound, validationError } from "@/lib/api/route";
import {
  createSessionCheckout,
  loadCheckoutContext,
  recordCheckoutAmounts,
} from "@/lib/services/coaching/coachCheckoutService";

const checkoutBodySchema = z.looseObject({ sessionId: z.any().optional() });

/** POST — Create a Stripe Checkout Session for a coaching session */
export const POST = defineRoute(
  { auth: "required", rateLimit: "coachingBooking", body: checkoutBodySchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();

    const { sessionId } = body;
    if (!sessionId) throw validationError(undefined, "sessionId required");

    const loaded = await loadCheckoutContext(supabase, user.id, sessionId);
    if (!loaded.ok) {
      switch (loaded.reason) {
        case "not_found":
          throw notFound("Session not found");
        case "forbidden":
          throw forbidden("Forbidden");
        case "not_payable":
          throw conflict("Session is not awaiting payment");
        case "stripe_not_ready":
          return NextResponse.json(
            { error: "Coach has not completed Stripe setup" },
            { status: 400 }
          );
        case "no_price":
          return NextResponse.json({ error: "Session has no valid price" }, { status: 400 });
      }
    }

    const checkoutSession = await createSessionCheckout(sessionId, loaded.context);
    await recordCheckoutAmounts(getSupabaseAdmin(), sessionId, loaded.context.amount);

    return NextResponse.json({ url: checkoutSession.url });
  }
);
