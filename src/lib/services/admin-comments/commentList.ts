/** Paginated admin list of character comments (`GET /api/admin/comments`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { fetchUserEmails } from "@/lib/services/userEmailsServerService";
import type { AdminComment } from "@/types/admin-comments";

type Client = SupabaseClient<Database>;
type CommentListRow = Database["public"]["Functions"]["list_admin_comments"]["Returns"][number];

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

function toAdminComment(row: CommentListRow, emails: Map<string, string | null>): AdminComment {
  return {
    id: row.id,
    contentExcerpt: toExcerpt(row.content),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    playerName: row.username ?? null,
    playerEmail: emails.get(row.user_id) ?? null,
    characterName: row.character_name ?? "",
    characterId: row.character_id,
  };
}

/**
 * One page of comments: search, sort and paging run in SQL (`list_admin_comments`,
 * migration 20261227000006). Needs the service-role client.
 */
export async function listAdminComments(
  supabase: Client,
  { search, sort_by, sort_order, offset, limit }: AdminCommentListQuery
): Promise<AdminCommentListResult> {
  const { data, error } = await supabase.rpc("list_admin_comments", {
    p_term: search?.trim() ?? "",
    p_sort_by: sort_by,
    p_ascending: sort_order === "asc",
    p_limit: limit,
    p_offset: offset,
  });
  if (error) {
    logger.error("Error fetching comments", { error });
    return { ok: false, message: "Failed to fetch comments" };
  }

  const rows = data ?? [];
  // Username from profiles; email from auth.users (no longer stored in profiles, issue #375).
  const emails = await fetchUserEmails([...new Set(rows.map((c) => c.user_id))]);
  return {
    ok: true,
    comments: rows.map((c) => toAdminComment(c, emails)),
    totalCount: Number(rows[0]?.total ?? 0),
  };
}
