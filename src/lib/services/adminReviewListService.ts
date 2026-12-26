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

interface ReviewListRow {
  id: string;
  user_id: string;
  game_id: string;
  rating: number;
  content: string;
  created_at: string;
  updated_at: string;
  games: { id: string; game_translations: Array<{ title: string }> } | null;
}

interface ProfileInfo {
  username: string | null;
  email: string | null;
}

function toExcerpt(html: string, maxLength = 100): string {
  const plain = html.replace(/<[^>]*>/g, "").trim();
  if (plain.length <= maxLength) return plain;
  return plain.slice(0, maxLength) + "…";
}

function toAdminReview(row: ReviewListRow, profilesMap: Map<string, ProfileInfo>): AdminReview {
  const profile = profilesMap.get(row.user_id);
  return {
    id: row.id,
    rating: row.rating,
    contentExcerpt: toExcerpt(row.content),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    playerName: profile?.username ?? null,
    playerEmail: profile?.email ?? null,
    gameTitle: row.games?.game_translations?.[0]?.title ?? "",
    gameId: row.game_id,
  };
}

/** Emails live in auth.users (issue #375), resolved through the service role. */
async function fetchProfilesMap(supabase: Client, userIds: string[]) {
  const map = new Map<string, ProfileInfo>();
  if (userIds.length === 0) return map;
  const [{ data }, emails] = await Promise.all([
    supabase.from("profiles").select("id, username").in("id", userIds),
    fetchUserEmails(userIds),
  ]);
  for (const p of data ?? []) {
    map.set(p.id, { username: p.username, email: emails.get(p.id) ?? null });
  }
  return map;
}

async function countAllReviews(supabase: Client): Promise<number | null> {
  const { count, error } = await supabase
    .from("game_reviews")
    .select("id", { count: "estimated", head: true });
  if (error) {
    logger.error("Error counting reviews", { error });
    return null;
  }
  return count ?? 0;
}

function sortRowsByGameTitle(rows: ReviewListRow[], sortOrder: string): ReviewListRow[] {
  const ascending = sortOrder === "asc";
  return [...rows].sort((a, b) => {
    const valA = (a.games?.game_translations?.[0]?.title ?? "").toLowerCase();
    const valB = (b.games?.game_translations?.[0]?.title ?? "").toLowerCase();
    const cmp = valA.localeCompare(valB);
    return ascending ? cmp : -cmp;
  });
}

async function fetchReviews(
  supabase: Client,
  query: ReviewQuery,
  matchingIds: string[] | undefined
): Promise<ReviewListRow[] | null> {
  const { sort_by, sort_order, page, limit } = query;
  const offset = (page - 1) * limit;
  if (matchingIds !== undefined && matchingIds.length === 0) return [];

  let request = supabase.from("game_reviews").select(
    `id, user_id, game_id, rating, content, created_at, updated_at,
     games(id, game_translations(title))`
  );
  if (matchingIds) request = request.in("id", matchingIds);

  const needsClientSort = sort_by === "player_name" || sort_by === "game_title";
  const dbSortColumn = needsClientSort ? "created_at" : sort_by;
  const { data, error } = await request
    .order(dbSortColumn, { ascending: sort_order === "asc" })
    .range(offset, offset + limit - 1);
  if (error) {
    logger.error("Error fetching reviews", { error });
    return null;
  }

  const rows = (data ?? []) as unknown as ReviewListRow[];
  return sort_by === "game_title" ? sortRowsByGameTitle(rows, sort_order) : rows;
}

async function findReviewIdsByPlayers(supabase: Client, userIds: string[], ids: Set<string>) {
  if (userIds.length === 0) return true;
  const { data: byPlayer, error } = await supabase
    .from("game_reviews")
    .select("id")
    .in("user_id", userIds);
  if (error) {
    logger.error("Error searching reviews by player", { error });
    return false;
  }
  for (const r of byPlayer ?? []) ids.add(r.id);
  return true;
}

/** Review IDs whose player name or game title matches the term. */
async function findMatchingReviewIds(supabase: Client, term: string): Promise<string[] | null> {
  const pattern = `%${term}%`;
  const [profilesResult, byGameResult] = await Promise.all([
    supabase.from("profiles").select("id").ilike("username", pattern),
    supabase
      .from("game_reviews")
      .select("id, games!inner(game_translations!inner(title))")
      .ilike("games.game_translations.title", pattern),
  ]);
  if (profilesResult.error) {
    logger.error("Error searching profiles", { error: profilesResult.error });
    return null;
  }
  if (byGameResult.error) {
    logger.error("Error searching reviews by game", { error: byGameResult.error });
    return null;
  }

  const ids = new Set<string>();
  for (const r of byGameResult.data ?? []) ids.add(r.id);
  const matchingUserIds = (profilesResult.data ?? []).map((p) => p.id);
  if (!(await findReviewIdsByPlayers(supabase, matchingUserIds, ids))) return null;
  return [...ids];
}

export type AdminReviewListResult =
  | { ok: true; reviews: AdminReview[]; totalCount: number }
  | { ok: false; message: string };

export async function listAdminReviews(
  supabase: Client,
  query: ReviewQuery
): Promise<AdminReviewListResult> {
  const term = query.search?.trim();
  let matchingIds: string[] | undefined;
  let totalCount: number;

  if (term) {
    const ids = await findMatchingReviewIds(supabase, term);
    if (ids === null) return { ok: false, message: "Failed to search reviews" };
    matchingIds = ids;
    totalCount = ids.length;
  } else {
    const count = await countAllReviews(supabase);
    if (count === null) return { ok: false, message: "Failed to count reviews" };
    totalCount = count;
  }

  const rows = await fetchReviews(supabase, query, matchingIds);
  if (rows === null) return { ok: false, message: "Failed to fetch reviews" };

  const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
  const profilesMap = await fetchProfilesMap(supabase, userIds);
  return { ok: true, reviews: rows.map((r) => toAdminReview(r, profilesMap)), totalCount };
}
