/** Server-sent event stream shared by the admin bulk sync routes. */

import "server-only";

export type SseSend = (data: Record<string, unknown>) => void;

export const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
};

/** Runs `produce` with an event sender, then closes the stream. */
export function createSseStream(produce: (send: SseSend) => Promise<void>): ReadableStream {
  return new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const send: SseSend = (data) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };
      await produce(send);
      controller.close();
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
  total = tally.successCount + tally.failCount
) {
  send({ type: "done", total, success: tally.successCount, failed: tally.failCount });
}
