/** SSE bulk sync of one IGDB field for many games (`POST /api/admin/bulk-import/sync`). */

import "server-only";

import { logger } from "@/lib/logger";
import { syncSingleField } from "@/lib/services/bulkFieldSync";
import { isBulkFieldAlias } from "@/lib/services/igdb-fields/registry";

import {
  type BulkImportClient,
  applyGameFieldFallback,
  fetchGamesMissingFieldPage,
} from "./gameFieldGaps";
import { type SseSend, type SyncTally, createSseStream, sendDone, wait } from "./sseStream";
import { runSyncQueue } from "./syncQueue";

// With 2 workers each waiting 500ms per sync, combined throughput stays at ~4
// IGDB requests/s, the documented rate limit. Raise WORKERS only with DELAY_MS.
const WORKERS = 2;
const DELAY_MS = 500;
const PAGE_SIZE = 200;

const FIELD_FALLBACKS: Record<string, { column: string; fallback: string | number | null }> = {
  cover: { column: "cover_image_url", fallback: "/assets/no-cover.png" },
  background: { column: "background_image_url", fallback: "none" },
  metascore: { column: "metascore", fallback: null },
  releaseDate: { column: "release_date", fallback: "1970-01-01" },
  playtime: { column: "playtime_normally", fallback: null },
};

type GameRef = { id: string; igdbId: number };

export interface GameFieldSyncRequest {
  field: string | undefined;
  /** null in "all" mode: the games missing the field are fetched page by page. */
  gameIds: GameRef[] | null;
  /** "All" mode resume point: the `nextCursor` of the previous chunk. */
  cursor: string | null;
}

async function applyFallback(
  getClient: () => Promise<BulkImportClient>,
  gameId: string,
  column: string,
  fallback: string | number | null
) {
  try {
    await applyGameFieldFallback(await getClient(), gameId, column, fallback);
  } catch (error) {
    logger.warn("Failed to apply fallback", { gameId, column, error });
  }
}

/**
 * Streams `syncing` / `success` / `error` events per game, then a `done`
 * summary whose `nextCursor` is non-null when "all" mode has more to do.
 */
export function createGameFieldSyncStream(
  { field, gameIds, cursor }: GameFieldSyncRequest,
  getClient: () => Promise<BulkImportClient>,
  requestSignal?: AbortSignal
): ReadableStream {
  const fallbackConfig = field ? FIELD_FALLBACKS[field] : undefined;

  return createSseStream(async (send: SseSend, signal) => {
    const tally: SyncTally = { successCount: 0, failCount: 0 };

    const syncGame = async ({ id, igdbId }: GameRef) => {
      send({ type: "syncing", igdbId, gameId: id });
      try {
        const result = await syncSingleField(id, igdbId, field || "cover");
        if (fallbackConfig && result.value === null) {
          await applyFallback(getClient, id, fallbackConfig.column, fallbackConfig.fallback);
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

    const getPage = async (afterId: string | null) =>
      isBulkFieldAlias(field)
        ? fetchGamesMissingFieldPage(await getClient(), field, afterId, PAGE_SIZE)
        : [];

    try {
      const nextCursor = await runSyncQueue({
        items: gameIds,
        fetchPage: getPage,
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
