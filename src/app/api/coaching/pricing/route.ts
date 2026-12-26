import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { findCoachIdByPlayer } from "@/lib/services/coaching/coachIdentity";
import {
  createCoachPricing,
  isOwnedCoachGame,
  listCoachPricing,
} from "@/lib/services/coaching/coachPricingService";
import { SESSION_TYPES, type SessionType } from "@/types/coaching";

const pricingBodySchema = z.looseObject({
  coachGameId: z.unknown().optional(),
  sessionType: z.unknown().optional(),
  priceAmount: z.unknown().optional(),
  priceCurrency: z.unknown().optional(),
  durationMinutes: z.unknown().optional(),
});

/**
 * GET /api/coaching/pricing
 * Get all pricing entries for the current user's coach games.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();

  const coachId = await findCoachIdByPlayer(supabase, user.id);
  if (!coachId) return NextResponse.json({ pricing: [] });

  const result = await listCoachPricing(supabase, coachId);
  if (!result.ok) {
    logger.error("Error fetching coach pricing", { error: result.error });
    return NextResponse.json({ error: "Failed to fetch pricing" }, { status: 500 });
  }

  return NextResponse.json({ pricing: result.value });
});

/**
 * POST /api/coaching/pricing
 * Create a new pricing entry. Body: { coachGameId, sessionType, priceAmount, priceCurrency, durationMinutes }
 */
export const POST = defineRoute(
  { auth: "required", rateLimit: "coachingProfile", body: pricingBodySchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();
    const { coachGameId, sessionType, priceAmount, priceCurrency, durationMinutes } = body;

    if (!coachGameId || !sessionType || !priceAmount || !priceCurrency || !durationMinutes) {
      throw validationError(undefined, "Missing required fields");
    }

    if (!SESSION_TYPES.includes(sessionType as SessionType)) {
      throw validationError(undefined, "Invalid session type");
    }

    if (!(await isOwnedCoachGame(supabase, coachGameId, user.id))) {
      throw notFound("Coach game not found");
    }

    const result = await createCoachPricing(supabase, body);
    if (!result.ok) {
      logger.error("Error creating coach pricing", { error: result.error });
      return NextResponse.json({ error: "Failed to create pricing" }, { status: 500 });
    }

    return NextResponse.json({ pricing: result.value }, { status: 201 });
  }
);
