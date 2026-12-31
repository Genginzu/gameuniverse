import { describe, it, expect, vi, beforeEach } from "vitest";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";
import type { BulkImportClient } from "@/lib/services/admin-bulk-import/gameFieldGaps";

const { syncCharacterField } = vi.hoisted(() => ({ syncCharacterField: vi.fn() }));
vi.mock("@/lib/services/bulkCharacterFieldSync", () => ({ syncCharacterField }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

const { createCharacterFieldSyncStream } =
  await import("@/lib/services/admin-bulk-import/characterFieldSyncStream");

const db = createSupabaseQueryMock();

async function runStream(characterIds: Array<{ id: string; igdbId: number }> | null) {
  const stream = createCharacterFieldSyncStream(
    { field: "image", characterIds, cursor: null },
    db.client as unknown as BulkImportClient
  );
  const text = await new Response(stream).text();
  return text
    .split("\n\n")
    .filter(Boolean)
    .map((chunk) => JSON.parse(chunk.replace(/^data: /, "")) as Record<string, unknown>);
}

describe("createCharacterFieldSyncStream", () => {
  beforeEach(() => {
    db.reset();
    syncCharacterField.mockReset();
  });

  it("records an attempt instead of a placeholder when IGDB has no image", async () => {
    syncCharacterField.mockResolvedValue({ success: true, value: null });

    const events = await runStream([{ id: "c1", igdbId: 1 }]);

    expect(db.callsFor("character_bulk_import_attempts", "upsert")).toHaveLength(1);
    expect(db.callsFor("characters", "update")).toHaveLength(0);
    expect(events.at(-1)).toMatchObject({ type: "done", success: 1, failed: 0, nextCursor: null });
  });

  it("records nothing when the image was stored or the sync failed", async () => {
    syncCharacterField
      .mockResolvedValueOnce({ success: true, value: "https://images.igdb.com/x.jpg" })
      .mockResolvedValueOnce({ success: false, error: "IGDB HTTP 401" });

    const events = await runStream([
      { id: "c1", igdbId: 1 },
      { id: "c2", igdbId: 2 },
    ]);

    expect(db.callsFor("character_bulk_import_attempts", "upsert")).toHaveLength(0);
    expect(events).toContainEqual({
      type: "error",
      igdbId: 2,
      gameId: "c2",
      error: "IGDB HTTP 401",
    });
    expect(events.at(-1)).toMatchObject({ type: "done", success: 1, failed: 1 });
  });

  it("passes the service-role client and the field to the sync", async () => {
    syncCharacterField.mockResolvedValue({ success: true, value: "url" });

    await runStream([{ id: "c1", igdbId: 9 }]);

    expect(syncCharacterField).toHaveBeenCalledWith(db.client, "c1", 9, "image");
  });

  it("pages through the missing characters in all mode", async () => {
    db.enqueue("rpc:list_characters_missing_image_after", {
      data: [{ id: "c1", igdb_id: 1 }],
    });
    syncCharacterField.mockResolvedValue({ success: true, value: "url" });

    const events = await runStream(null);

    expect(syncCharacterField).toHaveBeenCalledTimes(1);
    expect(events.at(-1)).toMatchObject({ type: "done", success: 1, nextCursor: null });
  });
});
