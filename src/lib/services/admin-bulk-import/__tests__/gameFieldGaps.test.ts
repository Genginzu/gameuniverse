import { describe, it, expect, vi } from "vitest";
import {
  countMissingGameFields,
  fetchGamesMissingFieldPage,
  listGamesMissingField,
  recordGameFieldAttempt,
  type BulkImportClient,
} from "@/lib/services/admin-bulk-import/gameFieldGaps";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";
import {
  BULK_FIELD_TO_OVERRIDE,
  BULK_IMPORTABLE_COLUMNS,
} from "@/lib/services/igdb-fields/registry";

function clientWith(rpcResult: { data: unknown; error: unknown }, titles: unknown[] = []) {
  const rpc = vi.fn(async () => rpcResult);
  const eq = vi.fn(async () => ({ data: titles }));
  const from = vi.fn(() => ({ select: () => ({ in: () => ({ eq }) }) }));
  return { client: { rpc, from } as unknown as BulkImportClient, rpc };
}

describe("countMissingGameFields", () => {
  it("asks every bulk field in one RPC and fills absent counts with 0", async () => {
    const { client, rpc } = clientWith({ data: { cover: 7 }, error: null });

    const counts = await countMissingGameFields(client);

    expect(rpc).toHaveBeenCalledTimes(1);
    const [name, args] = rpc.mock.calls[0] as unknown as [string, { p_fields: unknown[] }];
    expect(name).toBe("count_games_missing_fields");
    expect(args.p_fields).toContainEqual({
      alias: "cover",
      column: BULK_IMPORTABLE_COLUMNS.cover,
      override: BULK_FIELD_TO_OVERRIDE.cover,
    });
    expect(Object.keys(counts).sort()).toEqual(Object.keys(BULK_IMPORTABLE_COLUMNS).sort());
    expect(counts.cover).toBe(7);
    expect(Object.values(counts).filter((count) => count === 0)).toHaveLength(
      Object.keys(BULK_IMPORTABLE_COLUMNS).length - 1
    );
  });
});

describe("listGamesMissingField", () => {
  it("maps the RPC page and reads the total from the window count", async () => {
    const row = {
      id: "g1",
      slug: "zelda",
      igdb_id: 1,
      cover_image_url: null,
      view_count: 3,
      metascore: null,
      total: 42,
    };
    const { client } = clientWith({ data: [row], error: null }, [
      { game_id: "g1", title: "Zelda" },
    ]);

    const page = await listGamesMissingField(client, "cover", 20, 0);

    expect(page).toEqual({
      games: [
        {
          id: "g1",
          slug: "zelda",
          igdbId: 1,
          title: "Zelda",
          coverImage: null,
          viewCount: 3,
          metascore: null,
        },
      ],
      total: 42,
    });
  });

  it("returns null when the RPC fails", async () => {
    const { client } = clientWith({ data: null, error: { message: "boom" } });
    expect(await listGamesMissingField(client, "cover", 20, 0)).toBeNull();
  });
});

describe("fetchGamesMissingFieldPage", () => {
  it("pages through the keyset RPC with the override exclusions", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("rpc:list_games_missing_field_after", { data: [{ id: "g2", igdb_id: 7 }] });

    const page = await fetchGamesMissingFieldPage(
      db.client as unknown as BulkImportClient,
      "playtime",
      "g1",
      200
    );

    expect(page).toEqual([{ id: "g2", igdbId: 7 }]);
    expect(db.callsFor("rpc:list_games_missing_field_after", "rpc")).toEqual([
      [
        {
          p_column: BULK_IMPORTABLE_COLUMNS.playtime,
          p_override: BULK_FIELD_TO_OVERRIDE.playtime,
          p_after: "g1",
          p_limit: 200,
        },
      ],
    ]);
  });

  it("throws when the RPC fails", async () => {
    const db = createSupabaseQueryMock();
    db.enqueue("rpc:list_games_missing_field_after", { error: { message: "boom" } });

    await expect(
      fetchGamesMissingFieldPage(db.client as unknown as BulkImportClient, "cover", null, 200)
    ).rejects.toThrow("boom");
  });
});

describe("recordGameFieldAttempt", () => {
  it("upserts the attempt under the override field name", async () => {
    const db = createSupabaseQueryMock();

    await recordGameFieldAttempt(db.client as unknown as BulkImportClient, "g1", "releaseDate");

    const [[row, options]] = db.callsFor("game_bulk_import_attempts", "upsert") as [
      [Record<string, unknown>, unknown],
    ];
    expect(row).toMatchObject({ game_id: "g1", field: BULK_FIELD_TO_OVERRIDE.releaseDate });
    expect(options).toEqual({ onConflict: "game_id,field" });
  });
});
