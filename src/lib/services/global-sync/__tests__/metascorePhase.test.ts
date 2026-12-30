import { describe, test, expect, vi, beforeEach } from "vitest";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";
import type { GlobalSyncClient } from "@/lib/services/global-sync/phaseBatch";

const db = createSupabaseQueryMock();
const mocks = vi.hoisted(() => ({ lookupMetacriticScore: vi.fn() }));

vi.mock("@/lib/services/metacriticService", () => ({
  lookupMetacriticScore: mocks.lookupMetacriticScore,
}));

const { syncMetascoreBatch } = await import("@/lib/services/global-sync/metascorePhase");

const ENTRY = { id: 1, igdb_id: 100, name: "Zelda", matched_game_id: "game-1" };
const client = db.client as unknown as GlobalSyncClient;

function queueSingleEntry() {
  db.enqueue("games", { data: { slug: "zelda" } }, {});
  db.enqueue("igdb_global_sync", { data: [ENTRY] }, {}, { count: 0 });
}

async function runBatch(skipIgdbIds?: number[]) {
  const result = await syncMetascoreBatch(client, skipIgdbIds);
  if (result.status !== "ok") throw new Error("batch fetch failed");
  return result.results;
}

beforeEach(() => {
  db.reset();
  mocks.lookupMetacriticScore.mockReset();
});

describe("syncMetascoreBatch", () => {
  test("writes a found score and marks the entry synced", async () => {
    queueSingleEntry();
    mocks.lookupMetacriticScore.mockResolvedValue({ status: "found", score: 88 });

    const [result] = await runBatch();

    expect(result).toMatchObject({ success: true, status: "found", score: 88 });
    expect(db.callsFor("games", "update")).toEqual([[{ metascore: 88 }]]);
    expect(db.callsFor("igdb_global_sync", "update")).toEqual([[{ is_metascore_synced: true }]]);
  });

  test("marks a game without a Metacritic score synced and keeps its metascore", async () => {
    queueSingleEntry();
    mocks.lookupMetacriticScore.mockResolvedValue({ status: "not_found" });

    const [result] = await runBatch();

    expect(result).toMatchObject({ success: true, status: "not_found", score: null });
    expect(db.callsFor("games", "update")).toEqual([]);
    expect(db.callsFor("igdb_global_sync", "update")).toEqual([[{ is_metascore_synced: true }]]);
  });

  test("leaves the entry pending and the score untouched when Metacritic fails", async () => {
    queueSingleEntry();
    mocks.lookupMetacriticScore.mockResolvedValue({ status: "error", error: "HTTP 429" });

    const [result] = await runBatch();

    expect(result).toMatchObject({ success: false, status: "error", error: "HTTP 429" });
    expect(db.callsFor("games", "update")).toEqual([]);
    expect(db.callsFor("igdb_global_sync", "update")).toEqual([]);
  });

  test("excludes the entries that already failed during the run", async () => {
    db.enqueue("igdb_global_sync", { data: [] });

    await syncMetascoreBatch(client, [5, 6]);

    expect(db.callsFor("igdb_global_sync", "not")).toContainEqual(["igdb_id", "in", "(5,6)"]);
  });
});
