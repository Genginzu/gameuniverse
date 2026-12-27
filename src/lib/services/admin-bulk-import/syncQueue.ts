/** Bounded, resumable work queue shared by the admin bulk sync streams. */

import "server-only";

import { SYNC_TIME_BUDGET_MS, canContinue } from "./sseStream";

export interface SyncQueueOptions<T extends { id: string }> {
  /** Explicit list (normal mode), or null to page through the missing rows ("all" mode). */
  items: T[] | null;
  /** Next page in id order after `afterId`. */
  fetchPage: (afterId: string | null) => Promise<T[]>;
  pageSize: number;
  workers: number;
  /** Resume point sent back by the previous chunk. */
  cursor: string | null;
  signal: AbortSignal;
  syncItem: (item: T) => Promise<void>;
}

/**
 * Syncs items until the list is done, the time budget is spent, or the client
 * disconnects. Returns the cursor to resume "all" mode from, or null when there
 * is nothing left.
 */
export async function runSyncQueue<T extends { id: string }>({
  items,
  fetchPage,
  pageSize,
  workers,
  cursor,
  signal,
  syncItem,
}: SyncQueueOptions<T>): Promise<string | null> {
  const deadline = Date.now() + SYNC_TIME_BUDGET_MS;

  // Workers share one array via shift(): items are taken in order, so the last
  // taken item marks a prefix of the page that is fully processed.
  const drain = async (queue: T[]) => {
    let lastTaken: T | undefined;
    const worker = async () => {
      while (queue.length > 0 && canContinue(signal, deadline)) {
        const next = queue.shift() as T;
        lastTaken = next;
        await syncItem(next);
      }
    };
    await Promise.all(Array.from({ length: workers }, () => worker()));
    return { lastTaken, exhausted: queue.length === 0 };
  };

  if (items) {
    await drain([...items]);
    return null;
  }

  let afterId = cursor;
  while (canContinue(signal, deadline)) {
    const page = await fetchPage(afterId);
    if (page.length === 0) return null;
    const { lastTaken, exhausted } = await drain(page);
    if (lastTaken) afterId = lastTaken.id;
    if (!exhausted) return afterId;
    if (page.length < pageSize) return null;
  }
  return afterId;
}
