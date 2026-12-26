/** Global sync phase writing IGDB age ratings, 10 games at a time. */
import "server-only";
import { IGDBService } from "@/lib/services/igdbService";
import { syncAgeRatings } from "@/lib/services/igdb-sync-fields";
import { runGlobalSyncPhase, type GlobalSyncClient } from "@/lib/services/global-sync/phaseBatch";

const BATCH_SIZE = 100;
const CHUNK_SIZE = 10;

interface ClassificationResult {
  igdbId: number;
  name: string;
  success: boolean;
  error?: string;
}

export function syncClassificationsBatch(supabase: GlobalSyncClient) {
  const spec = {
    flag: "is_classifications_synced",
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching for classifications sync",
  } as const;
  return runGlobalSyncPhase(supabase, spec, async (entries) => {
    const igdbMap = await IGDBService.getClassificationsBatch(entries.map((e) => e.igdb_id));
    const results: ClassificationResult[] = [];
    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const chunkResults = await Promise.all(
        entries.slice(i, i + CHUNK_SIZE).map(async (entry) => {
          try {
            const igdbGame = igdbMap.get(entry.igdb_id);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            if (igdbGame) await syncAgeRatings(supabase as any, entry.matched_game_id, igdbGame);
            await supabase
              .from("igdb_global_sync")
              .update({ is_classifications_synced: true })
              .eq("id", entry.id);
            return { igdbId: entry.igdb_id, name: entry.name, success: true };
          } catch (error) {
            return {
              igdbId: entry.igdb_id,
              name: entry.name,
              success: false,
              error: (error as Error).message,
            };
          }
        })
      );
      results.push(...chunkResults);
    }
    return results;
  });
}
