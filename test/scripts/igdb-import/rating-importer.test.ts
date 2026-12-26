import { describe, it, expect, vi, beforeEach } from "vitest";
import type { IGDBGame } from "../../../src/types/igdb";

type Result = { data: unknown; error: unknown };

/** Responses keyed by table; each `.single()` or awaited insert consumes the next one. */
let responses: Record<string, Result[]> = {};
let inserts: Array<{ table: string; row: unknown }> = [];

function next(table: string): Result {
  return responses[table]?.shift() ?? { data: null, error: null };
}

function chain(table: string) {
  const query: Record<string, unknown> = {};
  query.select = () => query;
  query.eq = () => query;
  query.single = () => Promise.resolve(next(table));
  query.insert = (row: unknown) => {
    inserts.push({ table, row });
    const result = next(table);
    return {
      ...result,
      select: () => ({ single: () => Promise.resolve(result) }),
    };
  };
  return query;
}

vi.mock("../../../scripts/igdb-import/shared/supabase-client", () => ({
  createScriptClient: () => ({ from: (table: string) => chain(table) }),
}));

const { createAgeRatings } = await import("../../../scripts/igdb-import/games/rating-importer");

function game(ageRatings: IGDBGame["age_ratings"]): IGDBGame {
  return { id: 1, name: "Game", slug: "game", age_ratings: ageRatings } as IGDBGame;
}

describe("createAgeRatings", () => {
  beforeEach(() => {
    responses = {};
    inserts = [];
  });

  it("does nothing without age ratings", async () => {
    await createAgeRatings("g1", game([]), false);
    expect(inserts).toEqual([]);
  });

  it("links existing system and rating, marking the first one primary", async () => {
    responses = {
      rating_systems: [{ data: { id: "sys-esrb" }, error: null }],
      ratings: [{ data: { id: "r-e" }, error: null }],
    };

    await createAgeRatings("g1", game([{ id: 10, organization: 1, rating_category: 3 }]), false);

    expect(inserts).toEqual([
      { table: "game_ratings", row: { game_id: "g1", rating_id: "r-e", is_primary: true } },
    ]);
  });

  it("creates a missing system and rating from the IGDB mappings", async () => {
    responses = {
      rating_systems: [
        { data: null, error: null },
        { data: { id: "sys-pegi" }, error: null },
      ],
      ratings: [
        { data: null, error: null },
        { data: { id: "r-pegi3" }, error: null },
      ],
    };

    await createAgeRatings("g1", game([{ id: 11, organization: 2, rating_category: 8 }]), false);

    expect(inserts.map((i) => i.table)).toEqual(["rating_systems", "ratings", "game_ratings"]);
    expect(inserts[1].row).toEqual({
      rating_system_id: "sys-pegi",
      code: "3",
      display_name: "PEGI 3",
      minimum_age: 3,
      icon_url: null,
    });
  });

  it("skips ratings of unknown organizations or with missing fields", async () => {
    await createAgeRatings(
      "g1",
      game([
        { id: 12, organization: 999, rating_category: 1 },
        { id: 13, organization: undefined, rating_category: 1 },
      ] as IGDBGame["age_ratings"]),
      false
    );
    expect(inserts).toEqual([]);
  });
});
