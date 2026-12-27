/** Admin paginated review listing with player / game search (`GET /api/admin/reviews`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { fetchUserEmails } from "@/lib/services/userEmailsServerService";
import type { adminReviewQuerySchema } from "@/lib/validations/admin-review-query";
import type { AdminReview } from "@/types/admin-reviews";

type Client = SupabaseClient<Database>;
type ReviewQuery = z.infer<typeof adminReviewQuerySchema>;
type ReviewListRow = Database["public"]["Functions"]["list_admin_reviews"]["Returns"][number];

function toExcerpt(html: string, maxLength = 100): string {
  const plain = html.replace(/<[^>]*>/g, "").trim();
  if (plain.length <= maxLength) return plain;
  return plain.slice(0, maxLength) + "…";
}

function toAdminReview(row: ReviewListRow, emails: Map<string, string | null>): AdminReview {
  return {
    id: row.id,
    rating: row.rating,
    contentExcerpt: toExcerpt(row.content),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    playerName: row.username ?? null,
    playerEmail: emails.get(row.user_id) ?? null,
    gameTitle: row.game_title ?? "",
    gameId: row.game_id,
  };
}

export type AdminReviewListResult =
  { ok: true; reviews: AdminReview[]; totalCount: number } | { ok: false; message: string };

/**
 * One page of reviews: search, sort and paging run in SQL (`list_admin_reviews`,
 * migration 20261227000006), so the result set never travels as an id list.
 * Needs the service-role client.
 */
export async function listAdminReviews(
  supabase: Client,
  query: ReviewQuery
): Promise<AdminReviewListResult> {
  const { search, sort_by, sort_order, page, limit } = query;
  const { data, error } = await supabase.rpc("list_admin_reviews", {
    p_term: search?.trim() ?? "",
    p_sort_by: sort_by,
    p_ascending: sort_order === "asc",
    p_limit: limit,
    p_offset: (page - 1) * limit,
  });
  if (error) {
    logger.error("Error fetching reviews", { error });
    return { ok: false, message: "Failed to fetch reviews" };
  }

  const rows = data ?? [];
  // Emails live in auth.users (issue #375), resolved through the service role.
  const emails = await fetchUserEmails([...new Set(rows.map((r) => r.user_id))]);
  return {
    ok: true,
    reviews: rows.map((r) => toAdminReview(r, emails)),
    totalCount: Number(rows[0]?.total ?? 0),
  };
}
