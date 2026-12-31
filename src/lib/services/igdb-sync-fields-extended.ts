/**
 * Fonctions de synchronisation IGDB → Supabase (suite).
 * Age ratings, versions, langues et playtime.
 */

import { IGDBService } from "./igdbService";
import type { IGDBGame } from "@/types/igdb";
import { updateAgeRatings } from "./game-import/age-ratings";
import { updateLanguages } from "./game-import/languages";
import type { SyncSupabaseClient } from "./igdb-sync";
import { deleteByGameId } from "./igdb-sync-fields";
import { tableByName } from "@/lib/utils/tableByName";
import { toGameVersionRows } from "@/lib/utils/gameVersionRows";
import { transformIgdbVideos } from "../../../scripts/igdb-import/games/video-transform";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Syncs age ratings with the import logic (PEGI primary, icons, descriptors,
 * missing rating systems created). IGDB having none, or failing, keeps the
 * local ratings.
 */
export async function syncAgeRatings(
  _supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  await updateAgeRatings(gameId, igdbGame);
}

/** Synchronise les versions (éditions) du jeu */
export async function syncVersions(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbId: number
): Promise<void> {
  const versions = await IGDBService.getGameVersions(igdbId);
  // IGDB returning nothing (or failing) keeps the local versions.
  if (!versions || versions.length === 0) return;
  await deleteByGameId(supabase, "game_versions", gameId);

  for (const row of toGameVersionRows(gameId, versions)) {
    await supabase.from("game_versions").insert(row).select("id").single();
  }
}

/**
 * Syncs supported languages with the import logic (canonical names from
 * supported_languages). IGDB having none keeps the local languages.
 */
export async function syncLanguages(
  _supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  await updateLanguages(gameId, igdbGame);
}

/** Synchronise le playtime */
export async function syncPlaytime(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbId: number
): Promise<void> {
  const timeToBeat = await IGDBService.getTimeToBeat(igdbId);

  const secondsToHours = (seconds: number | null | undefined): number | null => {
    if (seconds === null || seconds === undefined || seconds === 0 || isNaN(seconds)) return null;
    const hours = Math.round((seconds / 3600) * 10) / 10;
    return hours > 99999.9 ? null : hours;
  };

  const playtime = {
    playtime_hastily: secondsToHours(timeToBeat?.hastily),
    playtime_normally: secondsToHours(timeToBeat?.normally),
    playtime_completely: secondsToHours(timeToBeat?.completely),
  };
  // IGDB has no time-to-beat data: the local playtime is kept.
  const known = Object.fromEntries(Object.entries(playtime).filter(([, hours]) => hours !== null));
  if (Object.keys(known).length === 0) return;

  const { error } = await supabase
    .from("games")
    .update({ ...known, playtime_updated_at: new Date().toISOString() })
    .eq("id", gameId);
  if (error) throw new Error(`Failed to sync playtime: ${error.message}`);
}

/**
 * Synchronise le PopScore IGDB — alimente igdb_pop_visits / want_to_play / playing.
 * Le trigger trg_games_hybrid_popularity recalcule hybrid_popularity_score.
 */
export async function syncPopularity(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbId: number
): Promise<void> {
  const primitives = await IGDBService.getPopularityPrimitives(igdbId);

  const { error } = await supabase
    .from("games")
    .update({
      igdb_pop_visits: primitives?.visits ?? null,
      igdb_pop_want_to_play: primitives?.wantToPlay ?? null,
      igdb_pop_playing: primitives?.playing ?? null,
      igdb_pop_updated_at: new Date().toISOString(),
    })
    .eq("id", gameId);
  if (error) throw new Error(`Failed to sync popularity: ${error.message}`);
}

/** Synchronise les vidéos — delete + re-insert depuis les données IGDB */
export async function syncVideos(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  if (!igdbGame.videos || igdbGame.videos.length === 0) return;
  await deleteByGameId(supabase, "game_videos", gameId);

  const rows = transformIgdbVideos(igdbGame.videos, gameId);
  for (const row of rows) {
    await supabase
      .from("game_videos")
      .insert({ ...row })
      .select("id")
      .single();
  }
}

/** Synchronise les jeux similaires — delete + re-insert depuis les données IGDB */
export async function syncSimilarGames(
  supabase: SyncSupabaseClient,
  gameId: string,
  igdbGame: IGDBGame
): Promise<void> {
  if (!igdbGame.similar_games || igdbGame.similar_games.length === 0) return;
  await deleteByGameId(supabase, "game_similar_games", gameId);

  // Resolve local game IDs for similar games that are already imported
  const { data: localGames } = await supabase
    .from("games")
    .select("id, igdb_id")
    .in("igdb_id", igdbGame.similar_games.map(String));

  const localMap = new Map<number, string>();
  for (const g of localGames ?? []) {
    const igdbId = g.igdb_id as number | null;
    if (igdbId !== null) localMap.set(igdbId, g.id as string);
  }

  // Import missing similar games from IGDB
  const missingIds = igdbGame.similar_games.filter((id) => !localMap.has(id));
  const importedNames: string[] = [];

  if (missingIds.length > 0) {
    const { GameImportService } = await import("./gameImportService");
    for (const missingId of missingIds) {
      try {
        const result = await GameImportService.importFromIGDB(missingId);
        if (result.success && result.game) {
          localMap.set(missingId, result.game.id);
          importedNames.push(result.game.title);
        }
      } catch {
        // Non-critical: continue with other similar games
      }
    }
  }

  for (let i = 0; i < igdbGame.similar_games.length; i++) {
    const similarIgdbId = igdbGame.similar_games[i];
    await tableByName(supabase as unknown as SupabaseClient, "game_similar_games")
      .insert({
        game_id: gameId,
        similar_igdb_id: similarIgdbId,
        similar_game_id: localMap.get(similarIgdbId) ?? null,
        display_order: i,
      })
      .select("id")
      .single();
  }
}
