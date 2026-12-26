/** One game of the caller's library (`/api/library/[gameId]`): status, removal, update. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { toLibraryStatus } from "@/lib/validations/library";
import type { LibraryStatus } from "@/types/library";

type Client = SupabaseClient<Database>;
type LibraryStatusValue = Database["public"]["Tables"]["user_library"]["Row"]["status"];

const MISSING_TABLE_WARNING = "user_library table not found - migration not applied yet";

export type LibraryEntryLookup =
  | { status: "ok"; inLibrary: boolean; libraryStatus?: LibraryStatus; addedAt?: string | null }
  | { status: "error" };

/** Removes a game from the library; a missing table counts as nothing to remove. */
export async function removeLibraryGame(
  supabase: Client,
  userId: string,
  gameId: string
): Promise<boolean> {
  const { error } = await supabase
    .from("user_library")
    .delete()
    .eq("user_id", userId)
    .eq("game_id", gameId);

  if (!error) return true;
  if (error.code === "PGRST205") {
    logger.warn(MISSING_TABLE_WARNING);
    return true;
  }
  logger.error("Error removing game from library", { error });
  return false;
}

/** Whether a game is in the library, with its status and date of addition. */
export async function getLibraryEntry(
  supabase: Client,
  userId: string,
  gameId: string
): Promise<LibraryEntryLookup> {
  const { data, error } = await supabase
    .from("user_library")
    .select("id, status, added_at")
    .eq("user_id", userId)
    .eq("game_id", gameId)
    .single();

  // PGRST116 = no rows returned
  if (error && error.code !== "PGRST116") {
    if (error.code === "PGRST205") {
      logger.warn(MISSING_TABLE_WARNING);
      return { status: "ok", inLibrary: false };
    }
    logger.error("Error checking game in library", { error });
    return { status: "error" };
  }

  return {
    status: "ok",
    inLibrary: !!data,
    libraryStatus: data ? toLibraryStatus(data.status) : undefined,
    addedAt: data?.added_at,
  };
}

/** Changes the status of a game already in the library: "not_in_library" otherwise. */
export async function updateLibraryEntryStatus(
  supabase: Client,
  userId: string,
  gameId: string,
  status: LibraryStatusValue
): Promise<"ok" | "not_in_library" | "error"> {
  const { data, error } = await supabase
    .from("user_library")
    .update({ status })
    .eq("user_id", userId)
    .eq("game_id", gameId)
    .select("id");

  if (error) {
    logger.error("Error updating library status", { error, gameId });
    return "error";
  }
  return !data || data.length === 0 ? "not_in_library" : "ok";
}
