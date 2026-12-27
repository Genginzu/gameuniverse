import { describe, it, expect } from "vitest";
import { groupByDay } from "@/lib/utils/groupByDay";

describe("groupByDay", () => {
  it("groups items sharing the same local day and keeps input order", () => {
    const items = [
      { id: 1, beginAt: "2027-01-15T10:00:00" },
      { id: 2, beginAt: "2027-01-15T19:15:00" },
      { id: 3, beginAt: "2027-01-16T17:00:00" },
    ];

    const groups = groupByDay(items, "en", "TBD");

    expect(groups.map((g) => g.items.map((i) => i.id))).toEqual([[1, 2], [3]]);
    expect(groups[0].label).toContain("15");
    expect(groups[0].label).toContain("January");
  });

  it("puts items without a date in a group labelled with the fallback", () => {
    const groups = groupByDay([{ beginAt: null }, { beginAt: null }], "fr", "Date à confirmer");

    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("Date à confirmer");
    expect(groups[0].items).toHaveLength(2);
  });
});
