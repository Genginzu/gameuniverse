/** Server-sent event stream shared by the admin bulk sync routes. */

import "server-only";

export type SseSend = (data: Record<string, unknown>) => void;

export const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
};

/**
 * Work budget of one bulk sync request. The routes declare `maxDuration = 300`;
 * the producers stop taking new items after this budget so the `done` event
 * (with its resume cursor) is always sent before Vercel kills the function.
 */
export const SYNC_TIME_BUDGET_MS = 240_000;

/** Largest explicit id list a bulk sync request accepts. */
export const MAX_SYNC_IDS = 200;

/**
 * Runs `produce` with an event sender and a signal, then closes the stream.
 * The signal aborts when the client disconnects (request signal or stream
 * cancel), so producers stop calling IGDB for a closed tab.
 */
export function createSseStream(
  produce: (send: SseSend, signal: AbortSignal) => Promise<void>,
  requestSignal?: AbortSignal
): ReadableStream {
  const controllerAbort = new AbortController();
  requestSignal?.addEventListener("abort", () => controllerAbort.abort(), { once: true });

  return new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const send: SseSend = (data) => {
        if (controllerAbort.signal.aborted) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          controllerAbort.abort();
        }
      };
      try {
        await produce(send, controllerAbort.signal);
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed by a client cancel
        }
      }
    },
    cancel() {
      controllerAbort.abort();
    },
  });
}

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface SyncTally {
  successCount: number;
  failCount: number;
}

export function sendDone(
  send: SseSend,
  tally: SyncTally,
  total = tally.successCount + tally.failCount,
  extra: Record<string, unknown> = {}
) {
  send({ type: "done", total, success: tally.successCount, failed: tally.failCount, ...extra });
}

/** True while a producer may start another item. */
export function canContinue(signal: AbortSignal, deadline: number): boolean {
  return !signal.aborted && Date.now() < deadline;
}
