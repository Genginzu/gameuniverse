import { createRouteHandlerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";
import { revalidateGamePages } from "@/lib/isr/revalidateGamePages";

/**
 * Real-time update types
 */
export type UpdateType = "game_created" | "game_updated" | "game_deleted" | "bulk_operation";

export interface GameUpdateEvent {
  type: UpdateType;
  gameId?: string;
  gameIds?: string[];
  slug?: string;
  timestamp: string;
  data?: Record<string, unknown>;
}

/**
 * Broadcast real-time updates to connected clients
 * This uses Supabase's real-time capabilities to notify clients of changes
 */
export async function broadcastGameUpdate(event: GameUpdateEvent) {
  try {
    const supabase = await createRouteHandlerClient();

    // Send real-time update via Supabase channel
    const channel = supabase.channel("game_updates");

    await channel.send({
      type: "broadcast",
      event: "game_update",
      payload: event,
    });
  } catch (error) {
    logger.error("Error broadcasting real-time update", { error });
    // Don't throw error as this is not critical for the main operation
  }
}

/**
 * Notify clients when a game is created
 */
export async function notifyGameCreated(
  gameId: string,
  slug: string,
  data?: Record<string, unknown>
) {
  await broadcastGameUpdate({
    type: "game_created",
    gameId,
    slug,
    timestamp: new Date().toISOString(),
    data,
  });
}

/**
 * Notify clients when a game is updated
 */
export async function notifyGameUpdated(
  gameId: string,
  slug?: string,
  data?: Record<string, unknown>
) {
  await broadcastGameUpdate({
    type: "game_updated",
    gameId,
    slug,
    timestamp: new Date().toISOString(),
    data,
  });
}

/**
 * Notify clients when a game is deleted
 */
export async function notifyGameDeleted(gameId: string, slug: string) {
  await broadcastGameUpdate({
    type: "game_deleted",
    gameId,
    slug,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Notify clients when bulk operations are performed
 */
export async function notifyBulkOperation(
  operation: "delete" | "update",
  gameIds: string[],
  data?: Record<string, unknown>
) {
  await broadcastGameUpdate({
    type: "bulk_operation",
    gameIds,
    timestamp: new Date().toISOString(),
    data: {
      operation,
      count: gameIds.length,
      ...data,
    },
  });
}

/**
 * Refreshes the public ISR pages of the given games after an admin write.
 * Slugs are looked up by id, so call it before deleting the rows or pass the
 * known slugs to `revalidateGamePages` directly.
 */
export async function invalidateGameCache(gameIds: string | string[]) {
  try {
    const ids = Array.isArray(gameIds) ? gameIds : [gameIds];
    if (ids.length === 0) return;

    const supabase = await createRouteHandlerClient();
    const { data, error } = await supabase.from("games").select("slug").in("id", ids);
    if (error) throw error;

    revalidateGamePages((data ?? []).map((game) => game.slug).filter(Boolean));
  } catch (error) {
    logger.error("Error invalidating game cache", { error });
  }
}

/**
 * Verify that deleted games are completely removed from all search results
 */
export async function verifyGameDeletionConsistency(
  gameIds: string[],
  supabaseClient?: ReturnType<typeof createRouteHandlerClient> extends Promise<infer T> ? T : never
): Promise<{
  isConsistent: boolean;
  inconsistencies: string[];
}> {
  try {
    const supabase = supabaseClient || (await createRouteHandlerClient());
    const inconsistencies: string[] = [];

    // Check if games still appear in any search results
    for (const gameId of gameIds) {
      // Check main games table
      const { data: gameExists } = await supabase
        .from("games")
        .select("id")
        .eq("id", gameId)
        .limit(1);

      if (gameExists && gameExists.length > 0) {
        inconsistencies.push(`Game ${gameId} still exists in games table`);
      }

      // Check related tables (should be empty due to CASCADE)
      const relatedTables = [
        "game_translations",
        "game_genres",
        "game_companies",
        "game_screenshots",
        "game_artwork",
        "game_videos",
        "game_prices",
      ] as const;

      for (const table of relatedTables) {
        const { data: relatedData } = await supabase
          .from(table)
          .select("id")
          .eq("game_id", gameId)
          .limit(1);

        if (relatedData && relatedData.length > 0) {
          inconsistencies.push(`Game ${gameId} still has data in ${table}`);
        }
      }
    }

    return {
      isConsistent: inconsistencies.length === 0,
      inconsistencies,
    };
  } catch (error) {
    logger.error("Error verifying game deletion consistency", { error });
    return {
      isConsistent: false,
      inconsistencies: [`Error during consistency check: ${error}`],
    };
  }
}
