/** Admin read, edit and deletion of one character comment (`/api/admin/comments/[id]`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import type { AdminCommentDetail } from "@/types/admin-comments";

type Client = SupabaseClient<Database>;

interface CommentDetailRow {
  id: string;
  user_id: string;
  character_id: string;
  content: string;
  created_at: string;
  updated_at: string;
  characters: { character_translations: Array<{ name: string }> } | null;
}

const DETAIL_SELECT = `
  id, user_id, character_id, content,
  created_at, updated_at,
  characters(character_translations(name))
`;

export type CommentDetailResult =
  | { status: "ok"; comment: AdminCommentDetail }
  | { status: "not_found" }
  | { status: "failed"; message: string };

function toAdminCommentDetail(row: CommentDetailRow, playerName: string | null) {
  return {
    id: row.id,
    userId: row.user_id,
    characterId: row.character_id,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    playerName,
    characterName: row.characters?.character_translations?.[0]?.name ?? "",
  };
}

async function withPlayerName(supabase: Client, data: unknown): Promise<AdminCommentDetail> {
  const row = data as CommentDetailRow;
  const { data: profile } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", row.user_id)
    .single();
  return toAdminCommentDetail(row, profile?.username ?? null);
}

export async function getAdminComment(
  supabase: Client,
  commentId: string
): Promise<CommentDetailResult> {
  const { data, error } = await supabase
    .from("character_comments")
    .select(DETAIL_SELECT)
    .eq("id", commentId)
    .single();
  if (error) {
    if (error.code === "PGRST116") return { status: "not_found" };
    logger.error("Error fetching comment", { error });
    return { status: "failed", message: "Failed to fetch comment" };
  }
  if (!data) return { status: "not_found" };
  return { status: "ok", comment: await withPlayerName(supabase, data) };
}

export async function commentExists(supabase: Client, commentId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("character_comments")
    .select("id")
    .eq("id", commentId)
    .single();
  return !error && Boolean(data);
}

/** Updates the content, then reads the comment back. */
export async function updateAdminComment(
  supabase: Client,
  commentId: string,
  content: string
): Promise<CommentDetailResult> {
  if (!(await commentExists(supabase, commentId))) return { status: "not_found" };

  const { error: updateError } = await supabase
    .from("character_comments")
    .update({ content, updated_at: new Date().toISOString() })
    .eq("id", commentId);
  if (updateError) {
    logger.error("Error updating comment", { error: updateError });
    return { status: "failed", message: "Failed to update comment" };
  }

  const { data: updated, error: fetchError } = await supabase
    .from("character_comments")
    .select(DETAIL_SELECT)
    .eq("id", commentId)
    .single();
  if (fetchError || !updated) {
    logger.error("Error fetching updated comment", { error: fetchError });
    return { status: "failed", message: "Failed to fetch updated comment" };
  }
  return { status: "ok", comment: await withPlayerName(supabase, updated) };
}

export async function deleteAdminComment(supabase: Client, commentId: string): Promise<boolean> {
  const { error } = await supabase.from("character_comments").delete().eq("id", commentId);
  if (error) logger.error("Error deleting comment", { error });
  return !error;
}
