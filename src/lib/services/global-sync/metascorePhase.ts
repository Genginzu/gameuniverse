/**
 * Global sync phase fetching metascores from Metacritic only, one game after
 * the other to respect its rate limit. A failure still marks the entry.
 */
import "server-only";
import { logger } from "@/lib/logger";
import { fetchMetacriticScore } from "@/lib/services/metacriticService";
import {
  runGlobalSyncPhase,
  type GlobalSyncClient,
  type GlobalSyncPhaseEntry,
} from "@/lib/services/global-sync/phaseBatch";

const BATCH_SIZE = 3;

interface MetascoreResult {
  success: boolean;
  igdbId: number;
  name: string;
  score: number | null;
  source: "metacritic" | "none";
  error?: string;
}

async function markMetascoreSynced(supabase: GlobalSyncClient, entryId: number) {
  await supabase.from("igdb_global_sync").update({ is_metascore_synced: true }).eq("id", entryId);
}

async function syncMetascore(
  supabase: GlobalSyncClient,
  entry: GlobalSyncPhaseEntry
): Promise<MetascoreResult> {
  const base = { igdbId: entry.igdb_id, name: entry.name };
  try {
    const { data: game } = await supabase
      .from("games")
      .select("slug")
      .eq("id", entry.matched_game_id)
      .single();

    const slug = game?.slug as string | undefined;
    let score: number | null = null;
    let source: "metacritic" | "none" = "none";

    if (slug) {
      const metacriticScore = await fetchMetacriticScore(slug);
      if (metacriticScore !== null) {
        score = metacriticScore;
        source = "metacritic";
      }
    }

    await supabase
      .from("games")
      .update({ metascore: score ?? null })
      .eq("id", entry.matched_game_id);

    await markMetascoreSynced(supabase, entry.id);
    return { ...base, success: true, score, source };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    logger.warn("Metascore sync failed", { igdbId: entry.igdb_id, error: msg });
    await markMetascoreSynced(supabase, entry.id);
    return { ...base, success: false, score: null, source: "none", error: msg };
  }
}

export function syncMetascoreBatch(supabase: GlobalSyncClient) {
  const spec = {
    flag: "is_metascore_synced",
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for metascore sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const results: MetascoreResult[] = [];
    for (const entry of entries) {
      results.push(await syncMetascore(supabase, entry));
    }
    return results;
  });
}
