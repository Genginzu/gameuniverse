/** SSE bulk sync of character images (`POST /api/admin/bulk-import-characters/sync`). */

import "server-only";

import { logger } from "@/lib/logger";
import { syncCharacterField } from "@/lib/services/bulkCharacterFieldSync";

import { applyCharacterFieldFallback, fetchCharactersMissingFieldPage } from "./characterFieldGaps";
import type { BulkImportClient } from "./gameFieldGaps";
import { type SyncTally, createSseStream, sendDone, wait } from "./sseStream";

const DELAY_MS = 100;
const PAGE_SIZE = 1000;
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

/** Syncs characters one by one, streaming per-character events and a `done` summary. */
export function createCharacterFieldSyncStream(
  { field, characterIds }: CharacterFieldSyncRequest,
  getClient: () => Promise<BulkImportClient>
): ReadableStream {
  const fallbackConfig = field ? FIELD_FALLBACKS[field] : undefined;

  return createSseStream(async (send) => {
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

    if (!characterIds && field) {
      for (let offset = 0; ;) {
        const rows = await fetchCharactersMissingFieldPage(
          await getClient(),
          field,
          offset,
          PAGE_SIZE
        );
        if (rows.length === 0) break;
        for (const char of rows) {
          if (char.igdb_id === null) continue;
          await syncChar(char.id, char.igdb_id);
        }
        offset += rows.length;
        if (rows.length < PAGE_SIZE) break;
      }
    } else if (characterIds) {
      for (const { id, igdbId } of characterIds) await syncChar(id, igdbId);
    }

    sendDone(send, tally);
  });
}
