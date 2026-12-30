import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { logger } from "@/lib/logger";
import { syncOneGame } from "@/lib/services/global-sync/syncOneGame";
import type { GlobalSyncImportResult } from "@/types/global-sync";

const BATCH_SIZE = 3;

export type GlobalSyncBatchResult =
  | { status: "fetch_failed" }
  | { status: "ok"; results: GlobalSyncImportResult[]; done: boolean; remaining: number };

/**
 * Phase 1: Lightweight import — game + translation + genres/companies/platforms.
 * No color extraction, no screenshots/artworks/videos/age ratings.
 * Processes the next unsynced entries sequentially, 100 ms apart. `skipIgdbIds`
 * holds the games that already failed during the current run: without it a
 * failing game is picked again by every batch and the run never ends.
 */
export async function runGlobalSyncBatch(
  skipIgdbIds: number[] = []
): Promise<GlobalSyncBatchResult> {
  const supabase = getSupabaseAdmin();
  const skipFilter = `(${skipIgdbIds.join(",")})`;

  let entriesQuery = supabase
    .from("igdb_global_sync")
    .select("id, igdb_id, name, cover_image_id")
    .eq("is_synced", false);
  if (skipIgdbIds.length > 0) entriesQuery = entriesQuery.not("igdb_id", "in", skipFilter);
  const { data: entries, error: fetchError } = await entriesQuery
    .order("igdb_id", { ascending: true })
    .limit(BATCH_SIZE);

  if (fetchError) {
    logger.error("Error fetching unsynced games", { fetchError });
    return { status: "fetch_failed" };
  }

  if (!entries || entries.length === 0) {
    return { status: "ok", results: [], done: true, remaining: 0 };
  }

  const results: GlobalSyncImportResult[] = [];
  for (const e of entries) {
    results.push(await syncOneGame(supabase, e));
    if (entries.indexOf(e) < entries.length - 1) {
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  let remainingQuery = supabase
    .from("igdb_global_sync")
    .select("id", { count: "exact", head: true })
    .eq("is_synced", false);
  if (skipIgdbIds.length > 0) remainingQuery = remainingQuery.not("igdb_id", "in", skipFilter);
  const { count: remaining } = await remainingQuery;

  return { status: "ok", results, done: false, remaining: remaining ?? 0 };
}
