import { describe, it, expect } from "vitest";
import {
  buildNameContainsClause,
  groupBy,
  maxPopularityByType,
} from "@/lib/services/igdbQueryHelpers";

describe("maxPopularityByType", () => {
  it("keeps the max value per type and null for missing types", () => {
    const rows = [
      { popularity_type: 1, value: 3 },
      { popularity_type: 1, value: 7 },
      { popularity_type: 3, value: 2 },
    ];
    expect(maxPopularityByType(rows)).toEqual({ visits: 7, wantToPlay: null, playing: 2 });
  });

  it("returns all nulls for no rows", () => {
    expect(maxPopularityByType([])).toEqual({ visits: null, wantToPlay: null, playing: null });
  });
});

describe("groupBy", () => {
  it("groups items by key, preserving order", () => {
    const grouped = groupBy([1, 2, 3, 4], (n) => n % 2);
    expect([...grouped.entries()]).toEqual([
      [1, [1, 3]],
      [0, [2, 4]],
    ]);
  });
});

describe("buildNameContainsClause", () => {
  it("requires every word and ignores extra whitespace", () => {
    expect(buildNameContainsClause("  Dragon   Quest ")).toBe(
      'name ~ *"Dragon"* & name ~ *"Quest"*'
    );
  });

  it("escapes quotes and wildcards", () => {
    expect(buildNameContainsClause('a"b c*')).toBe('name ~ *"a\\"b"* & name ~ *"c\\*"*');
  });
});
