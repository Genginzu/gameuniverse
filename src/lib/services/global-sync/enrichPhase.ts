/**
 * Global sync phase 2: enriches imported games with IGDB data (no color
 * extraction), respecting admin overrides.
 */
import "server-only";
import { logger } from "@/lib/logger";
import { IGDBService } from "@/lib/services/igdbService";
import { syncTrackedFields } from "@/lib/services/igdb-fields/override-aware-sync";
import {
  runGlobalSyncPhase,
  type GlobalSyncClient,
  type GlobalSyncPhaseEntry,
} from "@/lib/services/global-sync/phaseBatch";
import type { TrackableField } from "@/types/admin-games";

const BATCH_SIZE = 2;

const ENRICHED_FIELDS: readonly TrackableField[] = [
  "screenshots",
  "artworks",
  "age_ratings",
  "versions",
  "languages",
  "playtime",
  "videos",
];

interface EnrichResult {
  success: boolean;
  igdbId: number;
  name: string;
  error?: string;
}

async function markEnriched(supabase: GlobalSyncClient, entryId: number) {
  await supabase.from("igdb_global_sync").update({ is_enriched: true }).eq("id", entryId);
}

async function enrichOneGame(
  supabase: GlobalSyncClient,
  entry: GlobalSyncPhaseEntry
): Promise<EnrichResult> {
  const base = { igdbId: entry.igdb_id, name: entry.name };
  try {
    const igdb = await IGDBService.getGameDetails(entry.igdb_id);
    if (!igdb) {
      await markEnriched(supabase, entry.id);
      return { ...base, success: false, error: "Not found on IGDB" };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await syncTrackedFields(supabase as any, {
      gameId: entry.matched_game_id,
      igdbId: entry.igdb_id,
      fields: ENRICHED_FIELDS,
      respectOverrides: true,
      igdbGame: igdb,
    });

    await markEnriched(supabase, entry.id);
    return { ...base, success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    logger.warn("Enrichment failed", { igdbId: entry.igdb_id, error: msg });
    return { ...base, success: false, error: msg };
  }
}

export function syncEnrichBatch(supabase: GlobalSyncClient) {
  const spec = {
    flag: "is_enriched",
    batchSize: BATCH_SIZE,
    fetchErrorMessage: "Error fetching games for enrichment",
  } as const;
  return runGlobalSyncPhase(supabase, spec, (entries) =>
    Promise.all(entries.map((entry) => enrichOneGame(supabase, entry)))
  );
}
