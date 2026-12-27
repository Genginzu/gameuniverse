/** SSE bulk sync of character images (`POST /api/admin/bulk-import-characters/sync`). */

import "server-only";

import { logger } from "@/lib/logger";
import { syncCharacterField } from "@/lib/services/bulkCharacterFieldSync";

import { applyCharacterFieldFallback, fetchCharactersMissingFieldPage } from "./characterFieldGaps";
import type { BulkImportClient } from "./gameFieldGaps";
import { type SyncTally, createSseStream, sendDone, wait } from "./sseStream";
import { runSyncQueue } from "./syncQueue";

const DELAY_MS = 100;
const PAGE_SIZE = 200;
const NO_IMAGE_FALLBACK = "/assets/no-cover.png";

const FIELD_FALLBACKS: Record<string, { column: string; fallback: string }> = {
  image: { column: "main_image", fallback: NO_IMAGE_FALLBACK },
  background: { column: "background_image", fallback: NO_IMAGE_FALLBACK },
};

type CharacterRef = { id: string; igdbId: number };

export interface CharacterFieldSyncRequest {
  field: string | undefined;
  /** null in "all" mode: the characters missing the field are fetched page by page. */
  characterIds: CharacterRef[] | null;
  /** "All" mode resume point: the `nextCursor` of the previous chunk. */
  cursor: string | null;
}

async function applyFallback(
  getClient: () => Promise<BulkImportClient>,
  charId: string,
  column: string,
  fallback: string
) {
  try {
    await applyCharacterFieldFallback(await getClient(), charId, column, fallback);
  } catch (error) {
    logger.warn("Failed to apply character fallback", { charId, column, error });
  }
}

/**
 * Syncs characters one by one, streaming per-character events and a `done`
 * summary whose `nextCursor` is non-null when "all" mode has more to do.
 */
export function createCharacterFieldSyncStream(
  { field, characterIds, cursor }: CharacterFieldSyncRequest,
  getClient: () => Promise<BulkImportClient>,
  requestSignal?: AbortSignal
): ReadableStream {
  const fallbackConfig = field ? FIELD_FALLBACKS[field] : undefined;

  return createSseStream(async (send, signal) => {
    const tally: SyncTally = { successCount: 0, failCount: 0 };

    const syncChar = async (id: string, igdbId: number) => {
      send({ type: "syncing", igdbId, gameId: id });
      try {
        const result = await syncCharacterField(id, igdbId, field || "image");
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
        logger.error("Character bulk sync failed", { id, igdbId, error });
      }
      await wait(DELAY_MS);
    };

    const getPage = async (afterId: string | null) =>
      field ? fetchCharactersMissingFieldPage(await getClient(), field, afterId, PAGE_SIZE) : [];

    try {
      const nextCursor = await runSyncQueue({
        items: characterIds,
        fetchPage: getPage,
        pageSize: PAGE_SIZE,
        workers: 1,
        cursor,
        signal,
        syncItem: ({ id, igdbId }) => syncChar(id, igdbId),
      });
      sendDone(send, tally, undefined, { nextCursor });
    } catch (error) {
      logger.error("Bulk character field sync aborted", { field, error });
      send({ type: "fatal", error: error instanceof Error ? error.message : "Unknown error" });
    }
  }, requestSignal);
}
