import { describe, it, expect, vi } from "vitest";
import {
  countMissingGameFields,
  listGamesMissingField,
  type BulkImportClient,
} from "@/lib/services/admin-bulk-import/gameFieldGaps";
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
