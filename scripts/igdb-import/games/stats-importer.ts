/** IGDB popularity primitives and time-to-beat, written onto the games row. */

import { createScriptClient } from "../shared/supabase-client";
import { IGDBService } from "../../../src/lib/services/igdbService";

/** Hours rounded to one decimal; null for missing or zero durations. */
export function secondsToHours(seconds: number | null | undefined): number | null {
  if (seconds === null || seconds === undefined || seconds === 0 || isNaN(seconds)) return null;
  return Math.round((seconds / 3600) * 10) / 10;
}

export async function fetchAndSavePopularity(
  gameId: string,
  igdbId: number,
  verbose: boolean
): Promise<void> {
  try {
    const primitives = await IGDBService.getPopularityPrimitives(igdbId);

    await createScriptClient()
      .from("games")
      .update({
        igdb_pop_visits: primitives?.visits ?? null,
        igdb_pop_want_to_play: primitives?.wantToPlay ?? null,
        igdb_pop_playing: primitives?.playing ?? null,
        igdb_pop_updated_at: new Date().toISOString(),
      })
      .eq("id", gameId);
  } catch (error) {
    if (verbose) {
      console.error(`[Importer] Error fetching popularity for IGDB ID ${igdbId}:`, error);
    }
  }
}

export async function fetchAndSavePlaytime(
  gameId: string,
  igdbId: number,
  verbose: boolean
): Promise<void> {
  try {
    const timeToBeat = await IGDBService.getTimeToBeat(igdbId);

    if (!timeToBeat) {
      if (verbose) console.log(`[Importer] No playtime data for IGDB ID: ${igdbId}`);
      return;
    }

    const hastily = secondsToHours(timeToBeat.hastily);
    const normally = secondsToHours(timeToBeat.normally);
    const completely = secondsToHours(timeToBeat.completely);

    if (hastily === null && normally === null && completely === null) return;

    await createScriptClient()
      .from("games")
      .update({
        playtime_hastily: hastily,
        playtime_normally: normally,
        playtime_completely: completely,
        playtime_updated_at: new Date().toISOString(),
      })
      .eq("id", gameId);
  } catch (error) {
    if (verbose) {
      console.error(`[Importer] Error fetching playtime for IGDB ID ${igdbId}:`, error);
    }
  }
}
