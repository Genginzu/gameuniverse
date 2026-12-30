/**
 * Shared loop of the global sync enrichment phases: take the next imported
 * entries whose phase flag is still false, process them, then count the rest.
 */
import "server-only";
import type { TablesUpdate } from "@/lib/database.types";
import type { getSupabaseAdmin } from "@/lib/supabase-admin";
import { logger } from "@/lib/logger";

export type GlobalSyncClient = ReturnType<typeof getSupabaseAdmin>;

export type GlobalSyncPhaseFlag =
  | "is_artworks_synced"
  | "is_classifications_synced"
  | "is_colors_synced"
  | "is_enriched"
  | "is_languages_synced"
  | "is_metascore_synced"
  | "is_playtime_synced"
  | "is_popularity_synced"
  | "is_screenshots_synced"
  | "is_versions_synced"
  | "is_videos_synced";

export interface GlobalSyncPhaseEntry {
  id: number;
  igdb_id: number;
  name: string;
  matched_game_id: string;
  cover_image_id?: string | null;
}

export interface GlobalSyncPhaseSpec {
  flag: GlobalSyncPhaseFlag;
  batchSize: number;
  fetchErrorMessage: string;
  columns?: string;
  /** Entries that already failed during the current run, left for the next one. */
  skipIgdbIds?: number[];
}

export type GlobalSyncPhaseResult<R> =
  { status: "fetch_failed" } | { status: "ok"; results: R[]; done: boolean; remaining: number };

const DEFAULT_COLUMNS = "id, igdb_id, name, matched_game_id";

async function countRemaining(supabase: GlobalSyncClient, spec: GlobalSyncPhaseSpec) {
  let query = supabase
    .from("igdb_global_sync")
    .select("id", { count: "exact", head: true })
    .eq("is_synced", true)
    .eq(spec.flag, false)
    .not("matched_game_id", "is", null);
  if (spec.skipIgdbIds?.length)
    query = query.not("igdb_id", "in", `(${spec.skipIgdbIds.join(",")})`);
  const { count } = await query;
  return count ?? 0;
}

export async function runGlobalSyncPhase<R>(
  supabase: GlobalSyncClient,
  spec: GlobalSyncPhaseSpec,
  process: (entries: GlobalSyncPhaseEntry[]) => Promise<R[]>
): Promise<GlobalSyncPhaseResult<R>> {
  let query = supabase
    .from("igdb_global_sync")
    .select(spec.columns ?? DEFAULT_COLUMNS)
    .eq("is_synced", true)
    .eq(spec.flag, false)
    .not("matched_game_id", "is", null);
  if (spec.skipIgdbIds?.length)
    query = query.not("igdb_id", "in", `(${spec.skipIgdbIds.join(",")})`);
  const { data, error: fetchError } = await query
    .order("igdb_id", { ascending: true })
    .limit(spec.batchSize);

  if (fetchError) {
    logger.error(spec.fetchErrorMessage, { fetchError });
    return { status: "fetch_failed" };
  }

  const entries = (data ?? []) as unknown as GlobalSyncPhaseEntry[];
  if (entries.length === 0) return { status: "ok", results: [], done: true, remaining: 0 };

  const results = await process(entries);
  return {
    status: "ok",
    results,
    done: false,
    remaining: await countRemaining(supabase, spec),
  };
}

export async function markPhaseSynced(
  supabase: GlobalSyncClient,
  flag: GlobalSyncPhaseFlag,
  entryIds: number[]
) {
  // A computed key widens to an index signature; `flag` is always a real column
  await supabase
    .from("igdb_global_sync")
    .update({ [flag]: true } as TablesUpdate<"igdb_global_sync">)
    .in("id", entryIds);
}

export const successResults = (entries: GlobalSyncPhaseEntry[]) =>
  entries.map((entry) => ({ igdbId: entry.igdb_id, name: entry.name, success: true }));
