/** SSE bulk sync of one IGDB field for many games (`POST /api/admin/bulk-import/sync`). */

import "server-only";

import { logger } from "@/lib/logger";
import { SKIPPED_OVERRIDE, syncSingleField } from "@/lib/services/bulkFieldSync";
import type { BulkFieldAlias } from "@/types/admin-games";

import {
  type BulkImportClient,
  fetchGamesMissingFieldPage,
  recordGameFieldAttempt,
} from "./gameFieldGaps";
import { type SseSend, type SyncTally, createSseStream, sendDone, wait } from "./sseStream";
import { runSyncQueue } from "./syncQueue";

// With 2 workers each waiting 500ms per sync, combined throughput stays at ~4
// IGDB requests/s, the documented rate limit. Raise WORKERS only with DELAY_MS.
const WORKERS = 2;
const DELAY_MS = 500;
const PAGE_SIZE = 200;

type GameRef = { id: string; igdbId: number };

export interface GameFieldSyncRequest {
  field: BulkFieldAlias;
  /** null in "all" mode: the games missing the field are fetched page by page. */
  gameIds: GameRef[] | null;
  /** "All" mode resume point: the `nextCursor` of the previous chunk. */
  cursor: string | null;
}

async function recordAttempt(supabase: BulkImportClient, gameId: string, field: BulkFieldAlias) {
  try {
    await recordGameFieldAttempt(supabase, gameId, field);
  } catch (error) {
    logger.warn("Failed to record bulk import attempt", { gameId, field, error });
  }
}

/**
 * Streams `syncing` / `success` / `error` events per game, then a `done`
 * summary whose `nextCursor` is non-null when "all" mode has more to do.
 * A game the source has no value for is recorded as attempted so it leaves the
 * missing list; one skipped by an admin override is left untouched.
 * `supabase` is the service-role client (gap RPCs and attempts are server-only).
 */
export function createGameFieldSyncStream(
  { field, gameIds, cursor }: GameFieldSyncRequest,
  supabase: BulkImportClient,
  requestSignal?: AbortSignal
): ReadableStream {
  return createSseStream(async (send: SseSend, signal) => {
    const tally: SyncTally = { successCount: 0, failCount: 0 };

    const syncGame = async ({ id, igdbId }: GameRef) => {
      send({ type: "syncing", igdbId, gameId: id });
      try {
        const result = await syncSingleField(id, igdbId, field);
        if (result.success && result.value === null && result.error !== SKIPPED_OVERRIDE) {
          await recordAttempt(supabase, id, field);
        }
        if (result.success) {
          tally.successCount++;
          send({ type: "success", igdbId, gameId: id });
        } else {
          tally.failCount++;
          send({ type: "error", igdbId, gameId: id, error: result.error });
        }
      } catch (error) {
        tally.failCount++;
        const message = error instanceof Error ? error.message : "Unknown error";
        send({ type: "error", igdbId, gameId: id, error: message });
        logger.error("Bulk sync failed for game", { igdbId, error });
      }
      await wait(DELAY_MS);
    };

    try {
      const nextCursor = await runSyncQueue({
        items: gameIds,
        fetchPage: (afterId) => fetchGamesMissingFieldPage(supabase, field, afterId, PAGE_SIZE),
        pageSize: PAGE_SIZE,
        workers: WORKERS,
        cursor,
        signal,
        syncItem: syncGame,
      });
      sendDone(send, tally, undefined, { nextCursor });
    } catch (error) {
      logger.error("Bulk game field sync aborted", { field, error });
      send({ type: "fatal", error: error instanceof Error ? error.message : "Unknown error" });
    }
  }, requestSignal);
}
