/** Character comments of `/api/comments`: listing, creation and author edits. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { rewardActivity } from "@/lib/services/activityRewards";
import {
  distinctAuthorIds,
  fetchAuthorProfilesMap,
  type AuthorProfileRow,
} from "@/lib/services/authorProfiles";
import { sortCommentsByDateDesc } from "@/lib/utils/commentSort";
import type { Comment, CommentsResponse } from "@/types/comment";

type Client = SupabaseClient<Database>;
type CommentRecord = Database["public"]["Tables"]["character_comments"]["Row"];

interface CommentRow {
  id: string;
  /** NULL once the author deleted their account (comment anonymised). */
  user_id: string | null;
  character_id: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export type ListCharacterCommentsResult =
  | { status: "ok"; response: CommentsResponse }
  | { status: "character_not_found" }
  | { status: "error" };

export type CreateCharacterCommentResult =
  | { status: "ok"; comment: CommentRecord }
  | { status: "character_not_found" }
  | { status: "duplicate" }
  | { status: "error" };

function toComment(row: CommentRow, profilesMap: Map<string, AuthorProfileRow>): Comment {
  const profile = row.user_id ? profilesMap.get(row.user_id) : undefined;
  return {
    id: row.id,
    userId: row.user_id,
    characterId: row.character_id,
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    playerName: profile?.username ?? null,
    playerAvatar: profile?.avatar_url ?? null,
  };
}

async function characterExists(supabase: Client, characterId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("characters")
    .select("id")
    .eq("id", characterId)
    .single();
  return !error && !!data;
}

/** All comments of a character, most recent first, with whether `userId` has commented. */
export async function listCharacterComments(
  supabase: Client,
  characterId: string,
  userId: string | null
): Promise<ListCharacterCommentsResult> {
  if (!(await characterExists(supabase, characterId))) return { status: "character_not_found" };

  const { data: rows, error } = await supabase
    .from("character_comments")
    .select("*")
    .eq("character_id", characterId)
    .order("created_at", { ascending: false });

  if (error) {
    if (error.code === "PGRST205") {
      return {
        status: "ok",
        response: { comments: [], totalCount: 0, userHasCommented: false },
      };
    }
    logger.error("Error fetching comments", { error });
    return { status: "error" };
  }

  const commentRows = (rows ?? []) as CommentRow[];
  const profilesMap = await fetchAuthorProfilesMap(supabase, distinctAuthorIds(commentRows));
  const comments = commentRows.map((row) => toComment(row, profilesMap));

  const userHasCommented = userId ? comments.some((c) => c.userId === userId) : false;
  const userComment = userId ? (comments.find((c) => c.userId === userId) ?? undefined) : undefined;

  return {
    status: "ok",
    response: {
      comments: sortCommentsByDateDesc(comments),
      totalCount: comments.length,
      userHasCommented,
      userComment,
    },
  };
}

/** Inserts the caller's single comment on a character, then rewards the activity. */
export async function createCharacterComment(
  supabase: Client,
  userId: string,
  characterId: string,
  content: string
): Promise<CreateCharacterCommentResult> {
  if (!(await characterExists(supabase, characterId))) return { status: "character_not_found" };

  const { data: comment, error } = await supabase
    .from("character_comments")
    .insert({ user_id: userId, character_id: characterId, content })
    .select()
    .single();

  if (error) {
    if (error.code === "23505") return { status: "duplicate" };
    logger.error("Error inserting comment", { error });
    return { status: "error" };
  }

  await rewardActivity({ kind: "character_comment_created", userId, commentId: comment.id });
  return { status: "ok", comment };
}

/** Updates the caller's comment on a character; null when nothing was updated. */
export async function updateCharacterComment(
  supabase: Client,
  userId: string,
  characterId: string,
  content: string
): Promise<CommentRecord | null> {
  const { data: comment, error } = await supabase
    .from("character_comments")
    .update({ content, updated_at: new Date().toISOString() })
    .eq("character_id", characterId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error || !comment) {
    logger.error("Error updating comment", { error });
    return null;
  }
  return comment;
}
