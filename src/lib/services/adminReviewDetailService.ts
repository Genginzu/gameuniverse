/** Admin read, update and delete of one game review (`/api/admin/reviews/[id]`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import type { ReviewInput } from "@/lib/validations/review";
import type { AdminReviewDetail } from "@/types/admin-reviews";

type Client = SupabaseClient<Database>;

interface ReviewDetailRow {
  id: string;
  user_id: string | null;
  game_id: string;
  rating: number;
  content: string;
  positive_points: string[];
  negative_points: string[];
  created_at: string;
  updated_at: string;
  games: { game_translations: Array<{ title: string; language_code?: string }> } | null;
}

// No profiles join: game_reviews has no FK to profiles.
const DETAIL_SELECT = `
  id, user_id, game_id, rating, content,
  positive_points, negative_points,
  created_at, updated_at,
  games(game_translations(title, language_code))
`;

/** Same preference as the list (`list_admin_reviews`): French, then English, then any. */
function pickGameTitle(translations: Array<{ title: string; language_code?: string }> = []) {
  const byLanguage = (code: string) => translations.find((tr) => tr.language_code === code);
  return (byLanguage("fr") ?? byLanguage("en") ?? translations[0])?.title ?? "";
}

function toAdminReviewDetail(row: ReviewDetailRow, playerName: string | null): AdminReviewDetail {
  return {
    id: row.id,
    userId: row.user_id,
    gameId: row.game_id,
    rating: row.rating,
    content: row.content,
    positivePoints: row.positive_points ?? [],
    negativePoints: row.negative_points ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    playerName,
    gameTitle: pickGameTitle(row.games?.game_translations),
  };
}

/** A null user id is an anonymised review (the author deleted their account). */
async function fetchPlayerName(supabase: Client, userId: string | null) {
  if (!userId) return null;
  const { data } = await supabase.from("profiles").select("username").eq("id", userId).single();
  return data?.username ?? null;
}

async function toDetail(supabase: Client, data: unknown) {
  const row = data as ReviewDetailRow;
  return toAdminReviewDetail(row, await fetchPlayerName(supabase, row.user_id));
}

export type ReviewFailure = { status: "not_found" } | { status: "failed"; message: string };

export async function getAdminReview(
  supabase: Client,
  reviewId: string
): Promise<{ status: "found"; review: AdminReviewDetail } | ReviewFailure> {
  const { data, error } = await supabase
    .from("game_reviews")
    .select(DETAIL_SELECT)
    .eq("id", reviewId)
    .single();
  if (error) {
    if (error.code === "PGRST116") return { status: "not_found" };
    logger.error("Error fetching review", { error });
    return { status: "failed", message: "Failed to fetch review" };
  }
  if (!data) return { status: "not_found" };
  return { status: "found", review: await toDetail(supabase, data) };
}

async function reviewExists(supabase: Client, reviewId: string) {
  const { data: existing, error } = await supabase
    .from("game_reviews")
    .select("id")
    .eq("id", reviewId)
    .single();
  return !error && !!existing;
}

export async function updateAdminReview(
  supabase: Client,
  reviewId: string,
  form: ReviewInput
): Promise<{ status: "updated"; review: AdminReviewDetail } | ReviewFailure> {
  if (!(await reviewExists(supabase, reviewId))) return { status: "not_found" };

  const { error: updateError } = await supabase
    .from("game_reviews")
    .update({
      rating: form.rating,
      content: form.content,
      positive_points: form.positivePoints,
      negative_points: form.negativePoints,
    })
    .eq("id", reviewId);
  if (updateError) {
    logger.error("Error updating review", { error: updateError });
    return { status: "failed", message: "Failed to update review" };
  }

  const { data: updated, error: fetchError } = await supabase
    .from("game_reviews")
    .select(DETAIL_SELECT)
    .eq("id", reviewId)
    .single();
  if (fetchError || !updated) {
    logger.error("Error fetching updated review", { error: fetchError });
    return { status: "failed", message: "Failed to fetch updated review" };
  }
  return { status: "updated", review: await toDetail(supabase, updated) };
}

export async function deleteAdminReview(
  supabase: Client,
  reviewId: string
): Promise<{ status: "deleted" } | ReviewFailure> {
  if (!(await reviewExists(supabase, reviewId))) return { status: "not_found" };
  const { error } = await supabase.from("game_reviews").delete().eq("id", reviewId);
  if (error) {
    logger.error("Error deleting review", { error });
    return { status: "failed", message: "Failed to delete review" };
  }
  return { status: "deleted" };
}
