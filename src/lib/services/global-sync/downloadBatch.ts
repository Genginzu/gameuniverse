/**
 * Downloads one cursor page of IGDB games into `igdb_global_sync`, matched
 * against local games. Existing entries are skipped to keep their sync state.
 */
import "server-only";
import { logger } from "@/lib/logger";
import { IGDBService } from "@/lib/services/igdbService";
import type { GlobalSyncClient } from "@/lib/services/global-sync/phaseBatch";

const IGDB_BATCH_SIZE = 500;

export type GlobalSyncDownloadResult =
  { status: "ok"; inserted: number; hasMore: boolean; lastId: number } | { status: "failed" };

async function localGameIdsByIgdbId(supabase: GlobalSyncClient, igdbIds: number[]) {
  const { data: existingGames } = await supabase
    .from("games")
    .select("id, igdb_id")
    .in("igdb_id", igdbIds);

  const igdbToGameMap = new Map<number, string>();
  for (const game of existingGames ?? []) {
    if (game.igdb_id) igdbToGameMap.set(game.igdb_id, game.id);
  }
  return igdbToGameMap;
}

export async function downloadGlobalSyncBatch(
  supabase: GlobalSyncClient,
  afterId: number,
  releaseYear: number | null = null
): Promise<GlobalSyncDownloadResult> {
  const games = await IGDBService.getGamesBatch(afterId, IGDB_BATCH_SIZE, releaseYear);
  if (games.length === 0) return { status: "ok", inserted: 0, hasMore: false, lastId: afterId };

  const igdbToGameMap = await localGameIdsByIgdbId(
    supabase,
    games.map((game) => game.id)
  );
  const rows = games.map((game) => ({
    igdb_id: game.id,
    name: game.name,
    cover_image_id: game.cover?.image_id || null,
    matched_game_id: igdbToGameMap.get(game.id) || null,
  }));

  const { error } = await supabase
    .from("igdb_global_sync")
    .upsert(rows, { onConflict: "igdb_id", ignoreDuplicates: true });

  if (error) {
    logger.error("Error inserting global sync batch", { error, afterId });
    return { status: "failed" };
  }

  return {
    status: "ok",
    inserted: games.length,
    hasMore: games.length === IGDB_BATCH_SIZE,
    lastId: games[games.length - 1].id,
  };
}
