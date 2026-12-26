import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound, validationError } from "@/lib/api/route";
import { reviewSchema } from "@/lib/validations/review";
import {
  createGameReview,
  listGameReviews,
  updateGameReview,
} from "@/lib/services/gameReviewsServerService";

/** gameId is read from the raw body, so the shared form schema must not strip it. */
const reviewBodySchema = reviewSchema.extend({ gameId: z.unknown().optional() });

/**
 * GET /api/reviews?gameId=<uuid>
 *
 * Returns all reviews for a game, sorted by date descending,
 * with player profiles, vote counts, user vote, average rating,
 * and whether the current user has reviewed.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, user }) => {
  const gameId = request.nextUrl.searchParams.get("gameId");
  if (!gameId) {
    throw validationError(undefined, "gameId query parameter is required");
  }

  const supabase = await createRouteHandlerClient();
  const result = await listGameReviews(supabase, gameId, user?.id ?? null);
  if (result.status === "game_not_found") throw notFound("Game not found");
  if (result.status === "error") {
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 });
  }
  return NextResponse.json(result.response);
});

/**
 * POST /api/reviews
 *
 * Create a new review for a game. Validates input with reviewSchema.
 * Automatically adds the game to the user's library if not already present.
 */
export const POST = defineRoute(
  { auth: "required", rateLimit: "review", writesContent: true, body: reviewBodySchema },
  async ({ user, body }) => {
    const gameId = body.gameId as string;
    if (!gameId) {
      throw validationError(undefined, "gameId is required");
    }

    const supabase = await createRouteHandlerClient();
    const result = await createGameReview(supabase, user.id, gameId, body);
    switch (result.status) {
      case "game_not_found":
        throw notFound("Game not found");
      case "duplicate":
        throw conflict("Vous avez déjà laissé un avis pour ce jeu");
      case "error":
        return NextResponse.json({ error: "Failed to create review" }, { status: 500 });
      case "ok":
        return NextResponse.json({ success: true, review: result.review }, { status: 201 });
    }
  }
);

/**
 * PUT /api/reviews
 *
 * Update an existing review. Only the review author can update their review.
 */
export const PUT = defineRoute(
  { auth: "required", rateLimit: "review", writesContent: true, body: reviewBodySchema },
  async ({ user, body }) => {
    const gameId = body.gameId as string;
    if (!gameId) {
      throw validationError(undefined, "gameId is required");
    }

    const supabase = await createRouteHandlerClient();
    const review = await updateGameReview(supabase, user.id, gameId, body);
    if (!review) {
      return NextResponse.json({ error: "Failed to update review" }, { status: 500 });
    }
    return NextResponse.json({ success: true, review });
  }
);
