/** SSE bulk sync of character images (`POST /api/admin/bulk-import-characters/sync`). */

import "server-only";

import { logger } from "@/lib/logger";
import { syncCharacterField } from "@/lib/services/bulkCharacterFieldSync";

import {
  type CharacterBulkField,
  fetchCharactersMissingImagePage,
  recordCharacterFieldAttempt,
} from "./characterFieldGaps";
import type { BulkImportClient } from "./gameFieldGaps";
import { type SyncTally, createSseStream, sendDone, wait } from "./sseStream";
import { runSyncQueue } from "./syncQueue";

const DELAY_MS = 100;
const PAGE_SIZE = 200;

type CharacterRef = { id: string; igdbId: number };

export interface CharacterFieldSyncRequest {
  field: CharacterBulkField;
  /** null in "all" mode: the characters missing the field are fetched page by page. */
  characterIds: CharacterRef[] | null;
  /** "All" mode resume point: the `nextCursor` of the previous chunk. */
  cursor: string | null;
}

async function recordAttempt(
  supabase: BulkImportClient,
  characterId: string,
  field: CharacterBulkField
) {
  try {
    await recordCharacterFieldAttempt(supabase, characterId, field);
  } catch (error) {
    logger.warn("Failed to record character bulk import attempt", { characterId, field, error });
  }
}

/**
 * Syncs characters one by one, streaming per-character events and a `done`
 * summary whose `nextCursor` is non-null when "all" mode has more to do.
 * A character IGDB has no value for is recorded as attempted so it leaves the
 * missing list; nothing is written to the character itself.
 * `supabase` is the service-role client (gap RPCs and attempts are server-only).
 */
export function createCharacterFieldSyncStream(
  { field, characterIds, cursor }: CharacterFieldSyncRequest,
  supabase: BulkImportClient,
  requestSignal?: AbortSignal
): ReadableStream {
  return createSseStream(async (send, signal) => {
    const tally: SyncTally = { successCount: 0, failCount: 0 };

    const syncChar = async ({ id, igdbId }: CharacterRef) => {
      send({ type: "syncing", igdbId, gameId: id });
      try {
        const result = await syncCharacterField(supabase, id, igdbId, field);
        if (result.success && result.value === null) await recordAttempt(supabase, id, field);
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

    try {
      const nextCursor = await runSyncQueue({
        items: characterIds,
        fetchPage: (afterId) => fetchCharactersMissingImagePage(supabase, afterId, PAGE_SIZE),
        pageSize: PAGE_SIZE,
        workers: 1,
        cursor,
        signal,
        syncItem: syncChar,
      });
      sendDone(send, tally, undefined, { nextCursor });
    } catch (error) {
      logger.error("Bulk character field sync aborted", { field, error });
      send({ type: "fatal", error: error instanceof Error ? error.message : "Unknown error" });
    }
  }, requestSignal);
}
