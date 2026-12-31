import { describe, it, expect, vi, beforeEach } from "vitest";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";
import type { BulkImportClient } from "@/lib/services/admin-bulk-import/gameFieldGaps";

const { syncSingleField } = vi.hoisted(() => ({ syncSingleField: vi.fn() }));
vi.mock("@/lib/services/bulkFieldSync", () => ({
  SKIPPED_OVERRIDE: "skipped:override",
  syncSingleField,
}));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

const { createGameFieldSyncStream } =
  await import("@/lib/services/admin-bulk-import/gameFieldSyncStream");

const db = createSupabaseQueryMock();

async function runStream(gameIds: Array<{ id: string; igdbId: number }>) {
  const stream = createGameFieldSyncStream(
    { field: "releaseDate", gameIds, cursor: null },
    db.client as unknown as BulkImportClient
  );
  const text = await new Response(stream).text();
  return text
    .split("\n\n")
    .filter(Boolean)
    .map((chunk) => JSON.parse(chunk.replace(/^data: /, "")) as Record<string, unknown>);
}

describe("createGameFieldSyncStream", () => {
  beforeEach(() => {
    db.reset();
    syncSingleField.mockReset();
  });

  it("records an attempt instead of a placeholder when the source has no value", async () => {
    syncSingleField.mockResolvedValue({ success: true, value: null });

    const events = await runStream([{ id: "g1", igdbId: 1 }]);

    expect(db.callsFor("game_bulk_import_attempts", "upsert")).toHaveLength(1);
    expect(db.callsFor("games", "update")).toHaveLength(0);
    expect(events.at(-1)).toMatchObject({ type: "done", success: 1, failed: 0, nextCursor: null });
  });

  it("leaves a game skipped by an admin override untouched", async () => {
    syncSingleField.mockResolvedValue({ success: true, value: null, error: "skipped:override" });

    await runStream([{ id: "g1", igdbId: 1 }]);

    expect(db.callsFor("game_bulk_import_attempts", "upsert")).toHaveLength(0);
    expect(db.callsFor("games", "update")).toHaveLength(0);
  });

  it("records nothing when the sync stored a value or failed", async () => {
    syncSingleField
      .mockResolvedValueOnce({ success: true, value: "2020-01-01" })
      .mockResolvedValueOnce({ success: false, error: "Metacritic: HTTP 403" });

    const events = await runStream([
      { id: "g1", igdbId: 1 },
      { id: "g2", igdbId: 2 },
    ]);

    expect(db.callsFor("game_bulk_import_attempts", "upsert")).toHaveLength(0);
    expect(events.at(-1)).toMatchObject({ type: "done", success: 1, failed: 1 });
  });
});
