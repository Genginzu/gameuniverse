import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { rewardActivity } from "@/lib/services/activityRewards";
import type { libraryStatusSchema } from "@/lib/validations/library";

export type AddGameToLibraryResult =
  | { status: "ok"; data: unknown }
  | { status: "game_not_found" }
  | { status: "unavailable" }
  | { status: "duplicate" }
  | { status: "error" };

/**
 * Add game to user's library (or to the wishlist with `status: "wishlist"`:
 * wanted but not bought yet).
 */
export async function addGameToLibrary(
  supabase: SupabaseClient<Database>,
  userId: string,
  gameId: string,
  status: z.infer<typeof libraryStatusSchema>
): Promise<AddGameToLibraryResult> {
  // Check if game exists
  const { data: game, error: gameError } = await supabase
    .from("games")
    .select("id")
    .eq("id", gameId)
    .single();

  if (gameError || !game) return { status: "game_not_found" };

  // Add game to user's library
  const { data, error } = await supabase
    .from("user_library")
    .insert({
      user_id: userId,
      game_id: gameId,
      status,
    })
    .select()
    .single();

  if (error) {
    // PGRST205 = table not found (migration not applied yet)
    if (error.code === "PGRST205") {
      logger.warn("user_library table not found - migration not applied yet");
      return { status: "unavailable" };
    }
    // Unique constraint violation
    if (error.code === "23505") return { status: "duplicate" };
    logger.error("Error adding game to library", { error });
    return { status: "error" };
  }

  // A wished game is not owned yet: no library reward until it is bought.
  if (status !== "wishlist") {
    await rewardActivity({ kind: "library_game_added", userId, gameId });
  }

  return { status: "ok", data };
}
