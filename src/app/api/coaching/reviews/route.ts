import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, forbidden, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { createSessionReview, listCoachReviews } from "@/lib/services/coaching/coachReviewService";

const createReviewSchema = z.looseObject({
  sessionId: z.any().optional(),
  rating: z.any().optional(),
  comment: z.any().optional(),
});

/** GET /api/coaching/reviews?coachId=xxx — Public: get reviews for a coach */
export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const supabase = await createRouteHandlerClient();
  const coachId = request.nextUrl.searchParams.get("coachId");
  if (!coachId) throw validationError(undefined, "coachId required");

  const result = await listCoachReviews(supabase, coachId);
  if (!result.ok) {
    logger.error("Error fetching reviews", { error: result.error });
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 });
  }

  return NextResponse.json({ reviews: result.value });
});

/** POST /api/coaching/reviews — Create a review for a completed session */
export const POST = defineRoute(
  { auth: "required", rateLimit: "review", writesContent: true, body: createReviewSchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();

    const { sessionId, rating, comment } = body;
    if (!sessionId || !rating) throw validationError(undefined, "sessionId and rating required");
    if (rating < 1 || rating > 5) throw validationError(undefined, "Rating must be 1-5");

    const result = await createSessionReview(supabase, user.id, { sessionId, rating, comment });
    if (!result.ok) {
      switch (result.reason) {
        case "session_not_found":
          throw notFound("Session not found");
        case "forbidden":
          throw forbidden("Forbidden");
        case "not_completed":
          return NextResponse.json({ error: "Session must be completed" }, { status: 400 });
        case "already_reviewed":
          throw conflict("Already reviewed");
        case "insert_failed":
          logger.error("Error creating review", { error: result.error });
          return NextResponse.json({ error: "Failed to create review" }, { status: 500 });
      }
    }

    return NextResponse.json({ review: result.review }, { status: 201 });
  }
);
