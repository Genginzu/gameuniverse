import { createRouteHandlerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";
import { revalidateGamePages } from "@/lib/isr/revalidatePages";

type RouteClient = Awaited<ReturnType<typeof createRouteHandlerClient>>;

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

/** Tables cleaned by ON DELETE CASCADE when a game is deleted. */
const GAME_RELATED_TABLES = [
  "game_translations",
  "game_genres",
  "game_companies",
  "game_screenshots",
  "game_artwork",
  "game_videos",
  "game_prices",
] as const;

/** Distinct ids of `column` found among `ids` in `table`; throws on a query error. */
async function idsStillPresent(
  supabase: RouteClient,
  table: "games" | (typeof GAME_RELATED_TABLES)[number],
  column: "id" | "game_id",
  ids: string[]
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from(table)
    .select(column)
    .in(column, ids)
    .limit(1000);
  if (error) throw new Error(`${table}: ${error.message}`);
  return new Set(((data ?? []) as unknown as Record<string, string>[]).map((row) => row[column]));
}

/**
 * Verifies that deleted games left no row behind: one query per table for the
 * whole id list, run in parallel (8 round trips in total, whatever the count).
 */
export async function verifyGameDeletionConsistency(
  gameIds: string[],
  supabaseClient?: RouteClient
): Promise<{
  isConsistent: boolean;
  inconsistencies: string[];
}> {
  try {
    const supabase = supabaseClient || (await createRouteHandlerClient());
    const [remainingGames, ...remainingRelated] = await Promise.all([
      idsStillPresent(supabase, "games", "id", gameIds),
      ...GAME_RELATED_TABLES.map((table) => idsStillPresent(supabase, table, "game_id", gameIds)),
    ]);

    const inconsistencies: string[] = [];
    for (const gameId of gameIds) {
      if (remainingGames.has(gameId)) {
        inconsistencies.push(`Game ${gameId} still exists in games table`);
      }
      GAME_RELATED_TABLES.forEach((table, i) => {
        if (remainingRelated[i].has(gameId)) {
          inconsistencies.push(`Game ${gameId} still has data in ${table}`);
        }
      });
    }

    return { isConsistent: inconsistencies.length === 0, inconsistencies };
  } catch (error) {
    logger.error("Error verifying game deletion consistency", { error });
    return {
      isConsistent: false,
      inconsistencies: [`Error during consistency check: ${error}`],
    };
  }
}
