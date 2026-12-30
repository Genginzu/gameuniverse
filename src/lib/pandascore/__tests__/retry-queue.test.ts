import { describe, it, expect } from "vitest";
import {
  planUpserts,
  retryChanges,
} from "../../../../supabase/functions/pandascore-incremental/lib/retry-queue.ts";

const NOW = new Date("2026-12-30T12:00:00.000Z");

describe("planUpserts", () => {
  it("keeps fresh ids first, dedupes queued ids and cuts at the cap", () => {
    expect(planUpserts([1, 2, 3], [3, 4, 5], 4)).toEqual({ take: [1, 2, 3, 4], capped: [5] });
  });

  it("takes everything under the cap", () => {
    expect(planUpserts([1], [2], 10)).toEqual({ take: [1, 2], capped: [] });
  });
});

describe("retryChanges", () => {
  const base = {
    type: "team" as const,
    take: [] as number[],
    failedIds: [] as number[],
    capped: [] as number[],
    deletedIds: [] as number[],
    previousAttempts: new Map<number, number>(),
    now: NOW,
  };

  it("removes synced ids and counts one more attempt for failed ones", () => {
    const changes = retryChanges({
      ...base,
      take: [1, 2, 3],
      failedIds: [2, 3],
      previousAttempts: new Map([[3, 4]]),
    });

    expect(changes.remove).toEqual([1]);
    expect(changes.upsert).toEqual([
      expect.objectContaining({ pandascore_id: 2, attempts: 1, last_error: "sync failed" }),
      expect.objectContaining({ pandascore_id: 3, attempts: 5, last_error: "sync failed" }),
    ]);
  });

  it("queues capped ids without counting an attempt", () => {
    const changes = retryChanges({ ...base, capped: [7, 8], previousAttempts: new Map([[8, 2]]) });

    expect(changes.upsert).toEqual([
      expect.objectContaining({ pandascore_id: 7, attempts: 0, last_error: "capped" }),
      expect.objectContaining({ pandascore_id: 8, attempts: 2, last_error: "capped" }),
    ]);
  });

  it("drops deleted ids from the queue instead of retrying them", () => {
    const changes = retryChanges({
      ...base,
      take: [1],
      failedIds: [1],
      capped: [2],
      deletedIds: [1, 2],
      previousAttempts: new Map([
        [1, 3],
        [2, 0],
      ]),
    });

    expect(changes.upsert).toEqual([]);
    expect(changes.remove).toEqual([1, 2]);
  });
});
