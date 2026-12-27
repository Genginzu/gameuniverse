/** SSE metascore sync from IGDB aggregated_rating (`POST /api/admin/bulk-import/sync-metascore`). */

import "server-only";

import { logger } from "@/lib/logger";
import { IGDBService } from "@/lib/services/igdbService";

import { type BulkImportClient, updateGameMetascore } from "./gameFieldGaps";
import {
  SYNC_TIME_BUDGET_MS,
  type SyncTally,
  canContinue,
  createSseStream,
  sendDone,
  wait,
} from "./sseStream";

const CONCURRENCY = 1;
const DELAY_MS = 300;

export interface MetascoreSyncGame {
  id: string;
  igdbId: number;
  slug: string;
}

async function fetchIgdbScore(igdbId: number): Promise<number | null> {
  const igdbGame = await IGDBService.getGameDetails(igdbId);
  return igdbGame?.aggregated_rating ? Math.round(igdbGame.aggregated_rating) : null;
}

/** A game without score is stored as null and still counts as a success. */
export function createMetascoreSyncStream(
  games: MetascoreSyncGame[],
  getClient: () => Promise<BulkImportClient>,
  requestSignal?: AbortSignal
): ReadableStream {
  return createSseStream(async (send, signal) => {
    const tally: SyncTally = { successCount: 0, failCount: 0 };
    const deadline = Date.now() + SYNC_TIME_BUDGET_MS;
    let nextIndex = 0;

    const syncGame = async (game: MetascoreSyncGame) => {
      send({ type: "syncing", gameId: game.id, igdbId: game.igdbId });
      try {
        const score = await fetchIgdbScore(game.igdbId);
        await updateGameMetascore(await getClient(), game.id, score);
        tally.successCount++;
        send({ type: "success", gameId: game.id, igdbId: game.igdbId, score });
      } catch (error) {
        tally.failCount++;
        const message = error instanceof Error ? error.message : "Unknown error";
        send({ type: "error", gameId: game.id, igdbId: game.igdbId, error: message });
        logger.error("Metascore sync failed", { gameId: game.id, error });
      }
    };

    const runWorker = async () => {
      while (nextIndex < games.length && canContinue(signal, deadline)) {
        await syncGame(games[nextIndex++]);
        await wait(DELAY_MS);
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, games.length) }, () => runWorker())
    );
    sendDone(send, tally, games.length);
  }, requestSignal);
}
