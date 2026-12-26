/** Helpful / not-helpful votes on game reviews (`/api/review-votes`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { reviewVoted } from "@/lib/services/notifications";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { VoteType } from "@/types/review";

type Client = SupabaseClient<Database>;

interface ExistingVoteRow {
  id: string;
  vote_type: string;
}

export type ToggleReviewVoteResult =
  | { status: "ok"; vote: { voteType: VoteType } | null }
  | { status: "review_not_found" }
  | { status: "own_review" }
  | { status: "error" };

async function applyVote(
  supabase: Client,
  userId: string,
  reviewId: string,
  voteType: VoteType,
  existingVote: ExistingVoteRow | null
): Promise<boolean> {
  if (existingVote) {
    const { error } = await untypedTable(supabase, "review_votes")
      .update({ vote_type: voteType })
      .eq("id", existingVote.id);
    if (error) logger.error("Error updating vote", { error });
    return !error;
  }
  const { error } = await untypedTable(supabase, "review_votes").insert({
    user_id: userId,
    review_id: reviewId,
    vote_type: voteType,
  });
  if (error) logger.error("Error inserting vote", { error });
  return !error;
}

/**
 * Creates the vote, switches its type, or removes it when the same type is sent
 * again. Only a brand-new vote notifies the review author.
 */
export async function toggleReviewVote(
  supabase: Client,
  userId: string,
  reviewId: string,
  voteType: VoteType
): Promise<ToggleReviewVoteResult> {
  const { data: review, error: reviewError } = await supabase
    .from("game_reviews")
    .select("id, user_id")
    .eq("id", reviewId)
    .single();

  if (reviewError || !review) return { status: "review_not_found" };
  if (review.user_id === userId) return { status: "own_review" };

  const { data: existingVoteData } = await untypedTable(supabase, "review_votes")
    .select("id, vote_type")
    .eq("user_id", userId)
    .eq("review_id", reviewId)
    .single();
  const existingVote = existingVoteData as ExistingVoteRow | null;

  if (existingVote && existingVote.vote_type === voteType) {
    const { error } = await untypedTable(supabase, "review_votes")
      .delete()
      .eq("id", existingVote.id);
    if (error) {
      logger.error("Error deleting vote", { error });
      return { status: "error" };
    }
    return { status: "ok", vote: null };
  }

  if (!(await applyVote(supabase, userId, reviewId, voteType, existingVote))) {
    return { status: "error" };
  }
  // An anonymised review (author deleted) has nobody to notify.
  if (!existingVote && review.user_id) {
    await reviewVoted({ reviewId, voterId: userId, authorId: review.user_id, voteType });
  }
  return { status: "ok", vote: { voteType } };
}

/** Removes the caller's vote on a review; false on a database error. */
export async function deleteReviewVote(
  supabase: Client,
  userId: string,
  reviewId: string
): Promise<boolean> {
  const { error } = await untypedTable(supabase, "review_votes")
    .delete()
    .eq("user_id", userId)
    .eq("review_id", reviewId);
  if (error) {
    logger.error("Error deleting vote", { error });
    return false;
  }
  return true;
}
