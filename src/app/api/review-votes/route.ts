import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { deleteReviewVote, toggleReviewVote } from "@/lib/services/reviewVotesServerService";
import type { VoteType } from "@/types/review";
import { defineRoute, forbidden, notFound, validationError } from "@/lib/api/route";

const VALID_VOTE_TYPES: VoteType[] = ["helpful", "not_helpful"];

const voteBodySchema = z.looseObject({
  reviewId: z.unknown().optional(),
  voteType: z.unknown().optional(),
});
const deleteVoteBodySchema = z.looseObject({ reviewId: z.unknown().optional() });

function isValidVoteType(value: unknown): value is VoteType {
  return typeof value === "string" && VALID_VOTE_TYPES.includes(value as VoteType);
}

/**
 * POST /api/review-votes
 *
 * Créer, modifier ou supprimer (toggle) un vote sur une review.
 * - Si aucun vote n'existe → crée le vote
 * - Si un vote existe avec un type différent → met à jour le type
 * - Si un vote existe avec le même type → supprime le vote (toggle off)
 */
export const POST = defineRoute(
  { auth: "required", rateLimit: "vote", body: voteBodySchema },
  async ({ user, body }) => {
    const { reviewId, voteType } = body;

    if (!isValidVoteType(voteType)) {
      throw validationError(undefined, "Invalid vote type");
    }
    if (!reviewId || typeof reviewId !== "string") {
      throw validationError(undefined, "Invalid vote type");
    }

    const supabase = await createRouteHandlerClient();
    const result = await toggleReviewVote(supabase, user.id, reviewId, voteType);
    switch (result.status) {
      case "review_not_found":
        throw notFound("Review not found");
      case "own_review":
        throw forbidden("Cannot vote on own review");
      case "error":
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
      case "ok":
        return NextResponse.json({ success: true, vote: result.vote });
    }
  }
);

/**
 * DELETE /api/review-votes
 *
 * Supprimer le vote de l'utilisateur courant sur une review.
 */
export const DELETE = defineRoute(
  { auth: "required", body: deleteVoteBodySchema },
  async ({ user, body }) => {
    const { reviewId } = body;
    if (!reviewId || typeof reviewId !== "string") throw notFound("Review not found");

    const supabase = await createRouteHandlerClient();
    if (!(await deleteReviewVote(supabase, user.id, reviewId))) {
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }
);
