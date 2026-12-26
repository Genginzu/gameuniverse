/** Paginated admin list of character comments (`GET /api/admin/comments`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { fetchUserEmails } from "@/lib/services/userEmailsServerService";
import type { AdminComment } from "@/types/admin-comments";

type Client = SupabaseClient<Database>;

interface CommentListRow {
  id: string;
  user_id: string;
  character_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  characters: { id: string; character_translations: Array<{ name: string }> } | null;
}

interface ProfileInfo {
  username: string | null;
  email: string | null;
}

export interface AdminCommentListQuery {
  search: string | undefined;
  sort_by: string;
  sort_order: string;
  offset: number;
  limit: number;
}

export type AdminCommentListResult =
  { ok: true; comments: AdminComment[]; totalCount: number } | { ok: false; message: string };

function toExcerpt(text: string, maxLength = 100): string {
  const plain = text.trim();
  if (plain.length <= maxLength) return plain;
  return plain.slice(0, maxLength) + "…";
}

function toAdminComment(row: CommentListRow, profilesMap: Map<string, ProfileInfo>): AdminComment {
  const profile = profilesMap.get(row.user_id);
  return {
    id: row.id,
    contentExcerpt: toExcerpt(row.content),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    playerName: profile?.username ?? null,
    playerEmail: profile?.email ?? null,
    characterName: row.characters?.character_translations?.[0]?.name ?? "",
    characterId: row.character_id,
  };
}

/** Username from profiles; email from auth.users (no longer stored in profiles, issue #375). */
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

/** Comment ids matching a term on the player name or the character name. */
async function findMatchingCommentIds(supabase: Client, term: string): Promise<string[] | null> {
  const pattern = `%${term}%`;
  const { data: matchingProfiles, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", pattern);
  if (profileError) {
    logger.error("Error searching profiles", { error: profileError });
    return null;
  }

  const matchingUserIds = (matchingProfiles ?? []).map((p) => p.id);
  const ids = new Set<string>();
  if (matchingUserIds.length > 0) {
    const { data: byPlayer, error } = await supabase
      .from("character_comments")
      .select("id")
      .in("user_id", matchingUserIds);
    if (error) {
      logger.error("Error searching comments by player", { error });
      return null;
    }
    for (const c of byPlayer ?? []) ids.add(c.id);
  }

  const { data: byCharacter, error } = await supabase
    .from("character_comments")
    .select("id, characters!inner(character_translations!inner(name))")
    .ilike("characters.character_translations.name", pattern);
  if (error) {
    logger.error("Error searching comments by character", { error });
    return null;
  }
  for (const c of byCharacter ?? []) ids.add(c.id);
  return [...ids];
}

async function countComments(supabase: Client, search: string | undefined) {
  if (search?.trim()) {
    const ids = await findMatchingCommentIds(supabase, search.trim());
    return ids === null ? null : ids.length;
  }
  const { count, error } = await supabase
    .from("character_comments")
    .select("id", { count: "exact", head: true });
  if (error) {
    logger.error("Error counting comments", { error });
    return null;
  }
  return count ?? 0;
}

/** Character name is a joined field Supabase cannot sort on. */
function sortRowsByCharacterName(rows: CommentListRow[], sortOrder: string) {
  const ascending = sortOrder === "asc";
  return [...rows].sort((a, b) => {
    const valA = (a.characters?.character_translations?.[0]?.name ?? "").toLowerCase();
    const valB = (b.characters?.character_translations?.[0]?.name ?? "").toLowerCase();
    const cmp = valA.localeCompare(valB);
    return ascending ? cmp : -cmp;
  });
}

async function fetchComments(
  supabase: Client,
  { search, sort_by, sort_order, offset, limit }: AdminCommentListQuery
): Promise<CommentListRow[] | null> {
  let matchingIds: string[] | undefined;
  if (search?.trim()) {
    const ids = await findMatchingCommentIds(supabase, search.trim());
    if (ids === null) return null;
    if (ids.length === 0) return [];
    matchingIds = ids;
  }

  let query = supabase.from("character_comments").select(
    `id, user_id, character_id, content, created_at, updated_at,
     characters(id, character_translations(name))`
  );
  if (matchingIds) query = query.in("id", matchingIds);

  const needsClientSort = sort_by === "player_name" || sort_by === "character_name";
  const dbSortColumn = needsClientSort ? "created_at" : sort_by;
  const { data, error } = await query
    .order(dbSortColumn, { ascending: sort_order === "asc" })
    .range(offset, offset + limit - 1);
  if (error) {
    logger.error("Error fetching comments", { error });
    return null;
  }

  const rows = (data ?? []) as unknown as CommentListRow[];
  return sort_by === "character_name" ? sortRowsByCharacterName(rows, sort_order) : rows;
}

export async function listAdminComments(
  supabase: Client,
  query: AdminCommentListQuery
): Promise<AdminCommentListResult> {
  const totalCount = await countComments(supabase, query.search);
  if (totalCount === null) return { ok: false, message: "Failed to count comments" };

  const rows = await fetchComments(supabase, query);
  if (rows === null) return { ok: false, message: "Failed to fetch comments" };

  const userIds = [...new Set(rows.map((c) => c.user_id).filter(Boolean))];
  const profilesMap = await fetchProfilesMap(supabase, userIds);
  return { ok: true, comments: rows.map((c) => toAdminComment(c, profilesMap)), totalCount };
}
