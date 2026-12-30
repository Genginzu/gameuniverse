/**
 * Global sync phase fetching metascores from Metacritic only, one game after
 * the other to respect its rate limit.
 *
 * - found: the score is written and the entry is marked synced.
 * - not_found: the entry is marked synced and the game keeps its current
 *   metascore. A synced entry whose game has no metascore is listed as
 *   "not found" in the admin tab, for a manual fill.
 * - error: Metacritic could not answer, nothing is written and the entry stays
 *   pending. The caller skips it for the rest of the run.
 */
import "server-only";
import { logger } from "@/lib/logger";
import { lookupMetacriticScore, type MetacriticLookup } from "@/lib/services/metacriticService";
import {
  runGlobalSyncPhase,
  type GlobalSyncClient,
  type GlobalSyncPhaseEntry,
  type GlobalSyncPhaseSpec,
} from "@/lib/services/global-sync/phaseBatch";
import type { GlobalSyncMetascoreResult as MetascoreResult } from "@/types/global-sync";

const BATCH_SIZE = 3;

async function markMetascoreSynced(supabase: GlobalSyncClient, entryId: number) {
  const { error } = await supabase
    .from("igdb_global_sync")
    .update({ is_metascore_synced: true })
    .eq("id", entryId);
  if (error) throw new Error(error.message);
}

async function lookupGameMetascore(
  supabase: GlobalSyncClient,
  gameId: string
): Promise<MetacriticLookup> {
  const { data: game, error } = await supabase
    .from("games")
    .select("slug")
    .eq("id", gameId)
    .single();
  if (error) return { status: "error", error: error.message };
  if (!game?.slug) return { status: "not_found" };
  return lookupMetacriticScore(game.slug);
}

async function syncMetascore(
  supabase: GlobalSyncClient,
  entry: GlobalSyncPhaseEntry
): Promise<MetascoreResult> {
  const base = { igdbId: entry.igdb_id, name: entry.name };
  try {
    const lookup = await lookupGameMetascore(supabase, entry.matched_game_id);

    if (lookup.status === "error") {
      logger.warn("Metascore lookup failed", { igdbId: entry.igdb_id, error: lookup.error });
      return { ...base, success: false, score: null, status: "error", error: lookup.error };
    }

    if (lookup.status === "found") {
      const { error } = await supabase
        .from("games")
        .update({ metascore: lookup.score })
        .eq("id", entry.matched_game_id);
      if (error) throw new Error(error.message);
    }

    await markMetascoreSynced(supabase, entry.id);
    const score = lookup.status === "found" ? lookup.score : null;
    return { ...base, success: true, score, status: lookup.status };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    logger.warn("Metascore sync failed", { igdbId: entry.igdb_id, error: msg });
    return { ...base, success: false, score: null, status: "error", error: msg };
  }
}

export function syncMetascoreBatch(supabase: GlobalSyncClient, skipIgdbIds: number[] = []) {
  const spec: GlobalSyncPhaseSpec = {
    flag: "is_metascore_synced",
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for metascore sync",
    skipIgdbIds,
  };
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const results: MetascoreResult[] = [];
    for (const entry of entries) {
      results.push(await syncMetascore(supabase, entry));
    }
    return results;
  });
}
