/**
 * Global sync phases that upsert per-game numbers from one IGDB batch call:
 * time-to-beat playtimes and PopScore primitives.
 */
import "server-only";
import { IGDBService } from "@/lib/services/igdbService";
import {
  markPhaseSynced,
  runGlobalSyncPhase,
  successResults,
  type GlobalSyncClient,
  type GlobalSyncPhaseEntry,
  type GlobalSyncPhaseFlag,
} from "@/lib/services/global-sync/phaseBatch";

const BATCH_SIZE = 200;

const secondsToHours = (seconds: number | null | undefined): number | null => {
  if (seconds === null || seconds === undefined || seconds === 0 || isNaN(seconds)) return null;
  const hours = Math.round((seconds / 3600) * 10) / 10;
  return hours > 99999.9 ? null : hours;
};

async function upsertGameRows(
  supabase: GlobalSyncClient,
  flag: GlobalSyncPhaseFlag,
  entries: GlobalSyncPhaseEntry[],
  gameRows: Array<Record<string, unknown>>
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase.from("games") as any).upsert(gameRows, {
    onConflict: "id",
    ignoreDuplicates: false,
  });
  await markPhaseSynced(
    supabase,
    flag,
    entries.map((entry) => entry.id)
  );
  return successResults(entries);
}

export function syncPlaytimeBatch(supabase: GlobalSyncClient) {
  const flag = "is_playtime_synced";
  const spec = {
    flag,
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for playtime sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const playtimeMap = await IGDBService.getPlaytimeBatch(entries.map((e) => e.igdb_id));
    const now = new Date().toISOString();
    const gameRows = entries.map((entry) => {
      const ttb = playtimeMap.get(entry.igdb_id);
      return {
        id: entry.matched_game_id,
        playtime_hastily: ttb ? secondsToHours(ttb.hastily) : null,
        playtime_normally: ttb ? secondsToHours(ttb.normally) : null,
        playtime_completely: ttb ? secondsToHours(ttb.completely) : null,
        playtime_updated_at: now,
      };
    });
    return upsertGameRows(supabase, flag, entries, gameRows);
  });
}

export function syncPopularityBatch(supabase: GlobalSyncClient) {
  const flag = "is_popularity_synced";
  const spec = {
    flag,
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for popularity sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const popMap = await IGDBService.getPopularityBatch(entries.map((e) => e.igdb_id));
    const now = new Date().toISOString();
    const gameRows = entries.map((entry) => {
      const popularity = popMap.get(entry.igdb_id);
      return {
        id: entry.matched_game_id,
        igdb_pop_visits: popularity?.visits ?? null,
        igdb_pop_want_to_play: popularity?.wantToPlay ?? null,
        igdb_pop_playing: popularity?.playing ?? null,
        igdb_pop_updated_at: now,
      };
    });
    return upsertGameRows(supabase, flag, entries, gameRows);
  });
}
