import { describe, it, expect, vi } from "vitest";
import {
  countMissingCharacterFields,
  fetchCharactersMissingImagePage,
  isCharacterBulkField,
  listCharactersMissingImage,
  recordCharacterFieldAttempt,
} from "@/lib/services/admin-bulk-import/characterFieldGaps";
import type { BulkImportClient } from "@/lib/services/admin-bulk-import/gameFieldGaps";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";

vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

const asClient = (db: ReturnType<typeof createSupabaseQueryMock>) =>
  db.client as unknown as BulkImportClient;

describe("isCharacterBulkField", () => {
  it("accepts the image only", () => {
    expect(isCharacterBulkField("image")).toBe(true);
    expect(isCharacterBulkField("background")).toBe(false);
    expect(isCharacterBulkField("toString")).toBe(false);
    expect(isCharacterBulkField(undefined)).toBe(false);
  });
});

describe("countMissingCharacterFields", () => {
  it("reads the image count from the count RPC", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("rpc:count_characters_missing_image", { data: 12 });

    expect(await countMissingCharacterFields(asClient(db))).toEqual({ image: 12 });
  });

  it("falls back to 0 when the RPC fails", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("rpc:count_characters_missing_image", { error: { message: "boom" } });

    expect(await countMissingCharacterFields(asClient(db))).toEqual({ image: 0 });
  });
});

describe("listCharactersMissingImage", () => {
  it("maps the RPC page with English names and the window total", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("rpc:list_characters_missing_image", {
      data: [{ id: "c1", slug: "link", igdb_id: 5, view_count: 3, total: 42 }],
    });
    db.enqueue("character_translations", { data: [{ character_id: "c1", name: "Link" }] });

    const page = await listCharactersMissingImage(asClient(db), 20, 0);

    expect(page).toEqual({
      games: [
        {
          id: "c1",
          slug: "link",
          igdbId: 5,
          title: "Link",
          coverImage: null,
          viewCount: 3,
          metascore: null,
        },
      ],
      total: 42,
    });
    expect(db.callsFor("rpc:list_characters_missing_image", "rpc")).toEqual([
      [{ p_limit: 20, p_offset: 0 }],
    ]);
  });

  it("returns null when the RPC fails", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("rpc:list_characters_missing_image", { error: { message: "boom" } });

    expect(await listCharactersMissingImage(asClient(db), 20, 0)).toBeNull();
  });
});

describe("fetchCharactersMissingImagePage", () => {
  it("pages through the keyset RPC", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("rpc:list_characters_missing_image_after", { data: [{ id: "c2", igdb_id: 7 }] });

    const page = await fetchCharactersMissingImagePage(asClient(db), "c1", 200);

    expect(page).toEqual([{ id: "c2", igdbId: 7 }]);
    expect(db.callsFor("rpc:list_characters_missing_image_after", "rpc")).toEqual([
      [{ p_after: "c1", p_limit: 200 }],
    ]);
  });

  it("throws when the RPC fails", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("rpc:list_characters_missing_image_after", { error: { message: "boom" } });

    await expect(fetchCharactersMissingImagePage(asClient(db), null, 200)).rejects.toThrow("boom");
  });
});

describe("recordCharacterFieldAttempt", () => {
  it("upserts the attempt under the column name", async () => {
    const db = createSupabaseQueryMock();

    await recordCharacterFieldAttempt(asClient(db), "c1", "image");

    const [[row, options]] = db.callsFor("character_bulk_import_attempts", "upsert") as [
      [Record<string, unknown>, unknown],
    ];
    expect(row).toMatchObject({ character_id: "c1", field: "main_image" });
    expect(options).toEqual({ onConflict: "character_id,field" });
  });

  it("throws when the upsert fails", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("character_bulk_import_attempts", { error: { message: "denied" } });

    await expect(recordCharacterFieldAttempt(asClient(db), "c1", "image")).rejects.toThrow(
      "denied"
    );
  });
});
