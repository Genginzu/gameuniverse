import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import {
  deleteCoachPricing,
  isOwnedPricing,
  pricingUpdates,
  updateCoachPricing,
} from "@/lib/services/coaching/coachPricingService";

const pricingUpdateSchema = z.looseObject({
  priceAmount: z.unknown().optional(),
  durationMinutes: z.unknown().optional(),
  isActive: z.unknown().optional(),
});

/**
 * PATCH /api/coaching/pricing/[id]
 * Update a pricing entry. Body: { priceAmount?, durationMinutes?, isActive? }
 */
export const PATCH = defineRoute(
  { auth: "required", rateLimit: "coachingProfile", body: pricingUpdateSchema },
  async ({ user, params, body }) => {
    const supabase = await createRouteHandlerClient();
    const { id } = params;

    if (!(await isOwnedPricing(supabase, id, user.id))) throw notFound("Pricing not found");

    const updates = pricingUpdates(body);
    if (Object.keys(updates).length === 0) {
      throw validationError(undefined, "No fields to update");
    }

    const result = await updateCoachPricing(supabase, id, updates);
    if (!result.ok) {
      logger.error("Error updating coach pricing", { error: result.error });
      return NextResponse.json({ error: "Failed to update pricing" }, { status: 500 });
    }

    return NextResponse.json({ pricing: result.value });
  }
);

/**
 * DELETE /api/coaching/pricing/[id]
 * Delete a pricing entry.
 */
export const DELETE = defineRoute({ auth: "required" }, async ({ user, params }) => {
  const supabase = await createRouteHandlerClient();
  const { id } = params;

  if (!(await isOwnedPricing(supabase, id, user.id))) throw notFound("Pricing not found");

  const { error } = await deleteCoachPricing(supabase, id);
  if (error) {
    logger.error("Error deleting coach pricing", { error });
    return NextResponse.json({ error: "Failed to delete pricing" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
});
