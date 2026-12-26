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

// With 2 workers each waiting 500ms per sync, combined throughput stays at ~4
// IGDB requests/s, the documented rate limit. Raise WORKERS only with DELAY_MS.
const WORKERS = 2;
const DELAY_MS = 500;
const PAGE_SIZE = 1000;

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

/** Streams `syncing` / `success` / `error` events per game, then a `done` summary. */
export function createGameFieldSyncStream(
  { field, gameIds }: GameFieldSyncRequest,
  getClient: () => Promise<BulkImportClient>
): ReadableStream {
  const fallbackConfig = field ? FIELD_FALLBACKS[field] : undefined;

  return createSseStream(async (send: SseSend) => {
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

    // Workers share one array via shift(): safe in single-threaded JS between awaits.
    const drainQueue = async (queue: GameRef[]) => {
      const worker = async () => {
        for (let next = queue.shift(); next; next = queue.shift()) await syncGame(next);
      };
      await Promise.all(Array.from({ length: WORKERS }, () => worker()));
    };

    if (!gameIds && isBulkFieldAlias(field)) {
      for (let offset = 0; ;) {
        const page = await fetchGamesMissingFieldPage(await getClient(), field, offset, PAGE_SIZE);
        if (page.rowCount === 0) break;
        await drainQueue(page.games);
        offset += page.rowCount;
        if (page.rowCount < PAGE_SIZE) break;
      }
    } else if (gameIds) {
      await drainQueue([...gameIds]);
    }

    sendDone(send, tally);
  });
}
