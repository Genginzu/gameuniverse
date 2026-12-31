import { describe, expect, it } from "vitest";
import {
  EMPTY_VALUE,
  countedListValue,
  decideField,
  imageValue,
  namedListValue,
  textValue,
} from "../../../../supabase/functions/_shared/webhook-review/field-values.ts";
import {
  VOLATILE_FIELDS,
  incomingFieldValues,
} from "../../../../supabase/functions/_shared/webhook-review/incoming-values.ts";
import type { IGDBGame } from "../../../../supabase/functions/_shared/igdb-types.ts";

const base = { hasOverride: false, forced: false };

describe("decideField", () => {
  it("keeps local data when IGDB sends nothing", () => {
    expect(decideField({ ...base, incoming: undefined, local: textValue("Local") })).toBe("kept");
    expect(decideField({ ...base, incoming: EMPTY_VALUE, local: textValue("Local") })).toBe("kept");
  });

  it("fills an empty local field automatically", () => {
    expect(decideField({ ...base, incoming: textValue("Story"), local: EMPTY_VALUE })).toBe("filled");
  });

  it("asks for a review when IGDB would replace existing data", () => {
    expect(decideField({ ...base, incoming: textValue("New"), local: textValue("Old") })).toBe(
      "review"
    );
  });

  it("applies a pure addition automatically", () => {
    const local = countedListValue(["s1", "s2", "s3", "s4", "s5", "s6", "s7"]);
    const incoming = countedListValue(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"]);
    expect(decideField({ ...base, incoming, local })).toBe("filled");
    const genres = namedListValue([{ key: "rpg" }, { key: "adventure" }]);
    expect(decideField({ ...base, incoming: genres, local: namedListValue([{ key: "rpg" }]) })).toBe(
      "filled"
    );
  });

  it("asks for a review when IGDB drops a local item, even while adding others", () => {
    const local = namedListValue([{ key: "rpg" }, { key: "puzzle" }]);
    const incoming = namedListValue([{ key: "rpg" }, { key: "adventure" }]);
    expect(decideField({ ...base, incoming, local })).toBe("review");
  });

  it("asks for a review on an addition to an admin-overridden field", () => {
    const local = namedListValue([{ key: "rpg" }]);
    const incoming = namedListValue([{ key: "rpg" }, { key: "adventure" }]);
    expect(decideField({ ...base, hasOverride: true, incoming, local })).toBe("review");
  });

  it("asks for a review on an admin-overridden field, even when empty", () => {
    const input = { ...base, hasOverride: true, incoming: textValue("New"), local: EMPTY_VALUE };
    expect(decideField(input)).toBe("review");
  });

  it("overwrites a field the admin forced", () => {
    const input = { ...base, forced: true, incoming: textValue("New"), local: textValue("Old") };
    expect(decideField(input)).toBe("overwritten");
  });

  it("refreshes volatile stats without review", () => {
    const input = { ...base, volatile: true, incoming: textValue("80.00"), local: textValue("75.00") };
    expect(decideField(input)).toBe("filled");
  });

  it("refreshes similar games without review", () => {
    expect(VOLATILE_FIELDS.has("similar_games")).toBe(true);
    const input = {
      ...base,
      volatile: VOLATILE_FIELDS.has("similar_games"),
      incoming: countedListValue(["1", "2", "3"]),
      local: countedListValue(["4", "5"]),
    };
    expect(decideField(input)).toBe("filled");
  });

  it("compares lists regardless of order", () => {
    const incoming = namedListValue([{ key: "a" }, { key: "b" }]);
    const local = namedListValue([{ key: "b" }, { key: "a" }]);
    expect(decideField({ ...base, incoming, local })).toBe("unchanged");
  });

  it("matches IGDB images across sizes", () => {
    const incoming = imageValue("https://images.igdb.com/igdb/image/upload/t_cover_big/co1abc.jpg");
    const local = imageValue("https://images.igdb.com/igdb/image/upload/t_1080p/co1abc.jpg");
    expect(decideField({ ...base, incoming, local })).toBe("unchanged");
  });
});

const idOnlyPayload = {
  id: 42504,
  name: "Lester the Unlikely",
  slug: "lester-the-unlikely",
  storyline: "It begins with a geeky teenage boy.",
  cover: 647061,
  genres: [8, 31],
  platforms: [19, 58],
  involved_companies: [151097, 151098],
  screenshots: [1926128, 1926127],
  first_release_date: 757382400,
};

describe("incomingFieldValues", () => {
  it("treats id-only fields as not sent when the IGDB game is unavailable", () => {
    const values = incomingFieldValues(idOnlyPayload, null);
    expect(values.storyline?.display).toBe("It begins with a geeky teenage boy.");
    expect(values.release_date?.display).toBe("1994-01-01");
    for (const field of ["cover_image", "background_image", "genres", "platforms", "companies"]) {
      expect(values).not.toHaveProperty(field);
    }
  });

  it("resolves id-only fields from the IGDB game", () => {
    const game = {
      id: 42504,
      name: "Lester the Unlikely",
      slug: "lester-the-unlikely",
      cover: { image_id: "co1abc" },
      genres: [{ id: 8, name: "Platform", slug: "platform" }],
      platforms: [{ id: 19, name: "SNES" }],
      involved_companies: [
        { company: { id: 1, name: "Visual Concepts", slug: "visual-concepts" }, developer: true, publisher: false },
      ],
      screenshots: [{ image_id: "sc1" }, { image_id: "sc2" }],
    } as IGDBGame;
    const values = incomingFieldValues(idOnlyPayload, game);
    expect(values.cover_image?.keys).toEqual(["co1abc"]);
    expect(values.background_image?.keys).toEqual(["sc1"]);
    expect(values.genres?.keys).toEqual(["platform"]);
    expect(values.platforms?.display).toBe("SNES");
    expect(values.companies?.keys).toEqual(["visual-concepts:developer"]);
    expect(values.screenshots?.count).toBe(2);
  });

  it("keys age ratings by rating system and code", () => {
    const game = {
      id: 1,
      name: "Game",
      slug: "game",
      age_ratings: [{ id: 10, organization: 2, rating_category: 8 }],
    } as IGDBGame;
    const values = incomingFieldValues({ id: 1, age_ratings: [10] }, game);
    expect(values.age_ratings?.keys).toEqual(["PEGI:3"]);
    expect(values.age_ratings?.display).toBe("PEGI 3");
  });

  it("ignores fields absent from the payload", () => {
    const values = incomingFieldValues({ id: 1, name: "Game" }, null);
    expect(Object.keys(values)).toEqual(["name"]);
  });
});
