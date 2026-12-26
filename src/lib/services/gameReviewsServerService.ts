/** Game reviews of `/api/reviews`: listing with votes, creation and author edits. */
import "server-only";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { rewardActivity } from "@/lib/services/activityRewards";
import {
  distinctAuthorIds,
  fetchAuthorProfilesMap,
  type AuthorProfileRow,
} from "@/lib/services/authorProfiles";
import type { createRouteHandlerClient } from "@/lib/supabase-server";
import { computeAverageRating, sortReviewsByHelpfulVotes } from "@/lib/utils/reviewRanking";
import {
  enrichReviewsWithVotes,
  fetchUserVotesMap,
  fetchVoteCountsMap,
} from "@/lib/utils/reviewVoteQueries";
import { sanitizeRichText } from "@/lib/utils/sanitizeRichText";
import type { ReviewInput } from "@/lib/validations/review";
import type { Review, ReviewsResponse, VoteType } from "@/types/review";

type Client = Awaited<ReturnType<typeof createRouteHandlerClient>>;
type ReviewRecord = Database["public"]["Tables"]["game_reviews"]["Row"];

interface ReviewRow {
  id: string;
  /** NULL once the author deleted their account (review anonymised). */
  user_id: string | null;
  game_id: string;
  rating: number;
  content: string;
  positive_points: string[];
  negative_points: string[];
  created_at: string;
  updated_at: string;
}

export type ListGameReviewsResult =
  | { status: "ok"; response: ReviewsResponse }
  | { status: "game_not_found" }
  | { status: "error" };

export type CreateGameReviewResult =
  | { status: "ok"; review: ReviewRecord }
  | { status: "game_not_found" }
  | { status: "duplicate" }
  | { status: "error" };

function toReview(row: ReviewRow, profilesMap: Map<string, AuthorProfileRow>): Review {
  const profile = row.user_id ? profilesMap.get(row.user_id) : undefined;
  return {
    id: row.id,
    userId: row.user_id,
    gameId: row.game_id,
    rating: row.rating,
    content: sanitizeRichText(row.content),
    positivePoints: row.positive_points ?? [],
    negativePoints: row.negative_points ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    playerName: profile?.username ?? null,
    playerAvatar: profile?.avatar_url ?? null,
  };
}

async function gameExists(supabase: Client, gameId: string): Promise<boolean> {
  const { data, error } = await supabase.from("games").select("id").eq("id", gameId).single();
  return !error && !!data;
}

function buildReviewsResponse(
  reviews: Review[],
  sortedReviews: ReviewsResponse["reviews"],
  userId: string | null
): ReviewsResponse {
  const userReview = userId ? (reviews.find((r) => r.userId === userId) ?? null) : null;
  return {
    reviews: sortedReviews,
    averageRating: computeAverageRating(reviews),
    totalCount: reviews.length,
    userHasReviewed: userId ? reviews.some((r) => r.userId === userId) : false,
    userReview: userReview ?? undefined,
  };
}

/** All reviews of a game with authors, vote counts and the caller's own votes. */
export async function listGameReviews(
  supabase: Client,
  gameId: string,
  userId: string | null
): Promise<ListGameReviewsResult> {
  if (!(await gameExists(supabase, gameId))) return { status: "game_not_found" };

  const { data: rows, error } = await supabase
    .from("game_reviews")
    .select("*")
    .eq("game_id", gameId)
    .order("created_at", { ascending: false });

  if (error) {
    if (error.code === "PGRST205") {
      return {
        status: "ok",
        response: { reviews: [], averageRating: null, totalCount: 0, userHasReviewed: false },
      };
    }
    logger.error("Error fetching reviews", { error });
    return { status: "error" };
  }

  const reviewRows = (rows ?? []) as ReviewRow[];
  const reviewIds = reviewRows.map((r) => r.id);
  const [profilesMap, voteCountsMap, userVotesMap] = await Promise.all([
    fetchAuthorProfilesMap(supabase, distinctAuthorIds(reviewRows)),
    fetchVoteCountsMap(supabase, reviewIds),
    userId
      ? fetchUserVotesMap(supabase, userId, reviewIds)
      : Promise.resolve(new Map<string, VoteType>()),
  ]);

  const reviews = reviewRows.map((row) => toReview(row, profilesMap));
  const reviewsWithVotes = enrichReviewsWithVotes(reviews, voteCountsMap, userVotesMap);
  const sortedReviews = sortReviewsByHelpfulVotes(reviewsWithVotes, userId);
  return { status: "ok", response: buildReviewsResponse(reviews, sortedReviews, userId) };
}

/** Inserts the caller's review, adds the game to their library, then rewards the activity. */
export async function createGameReview(
  supabase: Client,
  userId: string,
  gameId: string,
  input: ReviewInput
): Promise<CreateGameReviewResult> {
  if (!(await gameExists(supabase, gameId))) return { status: "game_not_found" };

  const { data: review, error } = await supabase
    .from("game_reviews")
    .insert({
      user_id: userId,
      game_id: gameId,
      rating: input.rating,
      content: input.content,
      positive_points: input.positivePoints,
      negative_points: input.negativePoints,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") return { status: "duplicate" };
    logger.error("Error inserting review", { error });
    return { status: "error" };
  }

  try {
    await supabase.from("user_library").insert({ user_id: userId, game_id: gameId, status: "owned" });
  } catch {
    logger.warn("Could not add game to library (may already exist)");
  }

  await rewardActivity({ kind: "review_created", userId, reviewId: review.id });
  return { status: "ok", review };
}

/** Updates the caller's review of a game; null when nothing was updated. */
export async function updateGameReview(
  supabase: Client,
  userId: string,
  gameId: string,
  input: ReviewInput
): Promise<ReviewRecord | null> {
  const { data: review, error } = await supabase
    .from("game_reviews")
    .update({
      rating: input.rating,
      content: input.content,
      positive_points: input.positivePoints,
      negative_points: input.negativePoints,
      updated_at: new Date().toISOString(),
    })
    .eq("game_id", gameId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error || !review) {
    logger.error("Error updating review", { error });
    return null;
  }
  return review;
}
