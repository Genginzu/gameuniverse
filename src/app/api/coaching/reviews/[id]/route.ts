import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, forbidden, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { respondToReview } from "@/lib/services/coaching/coachReviewService";

const reviewResponseSchema = z.looseObject({ response: z.any().optional() });

/** PATCH /api/coaching/reviews/[id] — Coach responds to a review */
export const PATCH = defineRoute(
  { auth: "required", rateLimit: "comment", writesContent: true, body: reviewResponseSchema },
  async ({ user, params, body }) => {
    const supabase = await createRouteHandlerClient();

    const { id } = params;
    const { response } = body;
    if (!response) throw validationError(undefined, "response required");

    const result = await respondToReview(supabase, user.id, id, response);
    if (!result.ok) {
      if (result.reason === "review_not_found") throw notFound("Review not found");
      if (result.reason === "forbidden") throw forbidden("Forbidden");
      logger.error("Error responding to review", { error: result.error });
      return NextResponse.json({ error: "Failed to respond" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  }
);
