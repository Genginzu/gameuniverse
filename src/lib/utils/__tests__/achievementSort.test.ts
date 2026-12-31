import { describe, it, expect } from "vitest";
import { sortAdminAchievements } from "@/lib/utils/achievementSort";
import type { AdminAchievement } from "@/types/admin-achievements";

function achievement(overrides: Partial<AdminAchievement>): AdminAchievement {
  return {
    id: overrides.key ?? "id",
    key: "key",
    category: "library",
    tier: "bronze",
    threshold: 1,
    xpValue: 10,
    icon: "lucide:trophy",
    nameFr: "Nom",
    nameEn: "Name",
    descriptionFr: "Description",
    descriptionEn: "Description",
    sortOrder: 1,
    ...overrides,
  };
}

const keys = (list: AdminAchievement[]) => list.map((a) => a.key);

describe("sortAdminAchievements", () => {
  it("sorts tiers by difficulty, not alphabetically", () => {
    const list = [
      achievement({ key: "g", tier: "gold" }),
      achievement({ key: "s", tier: "silver" }),
      achievement({ key: "b", tier: "bronze" }),
    ];
    expect(keys(sortAdminAchievements(list, "tier", "asc", "fr"))).toEqual(["b", "s", "g"]);
    expect(keys(sortAdminAchievements(list, "tier", "desc", "fr"))).toEqual(["g", "s", "b"]);
  });

  it("default order groups by category in display order, then sort_order", () => {
    const list = [
      achievement({ key: "playtime_2", category: "playtime", sortOrder: 2 }),
      achievement({ key: "library_2", category: "library", sortOrder: 2 }),
      achievement({ key: "playtime_1", category: "playtime", sortOrder: 1 }),
      achievement({ key: "library_1", category: "library", sortOrder: 1 }),
    ];
    expect(keys(sortAdminAchievements(list, "sort_order", "asc", "fr"))).toEqual([
      "library_1",
      "library_2",
      "playtime_1",
      "playtime_2",
    ]);
  });

  it("breaks ties deterministically so pages never overlap", () => {
    const list = [
      achievement({ key: "c", threshold: 5 }),
      achievement({ key: "a", threshold: 5 }),
      achievement({ key: "b", threshold: 5 }),
    ];
    const once = keys(sortAdminAchievements(list, "threshold", "desc", "fr"));
    const reversed = keys(sortAdminAchievements([...list].reverse(), "threshold", "desc", "fr"));
    expect(once).toEqual(["a", "b", "c"]);
    expect(reversed).toEqual(once);
  });

  it("sorts names in the requested locale, ignoring accents and case", () => {
    const list = [
      achievement({ key: "x", nameFr: "Été", nameEn: "Alpha" }),
      achievement({ key: "y", nameFr: "abeille", nameEn: "Zulu" }),
    ];
    expect(keys(sortAdminAchievements(list, "name", "asc", "fr"))).toEqual(["y", "x"]);
    expect(keys(sortAdminAchievements(list, "name", "asc", "en"))).toEqual(["x", "y"]);
  });

  it("does not mutate the input", () => {
    const list = [achievement({ key: "b" }), achievement({ key: "a" })];
    sortAdminAchievements(list, "key", "asc", "fr");
    expect(keys(list)).toEqual(["b", "a"]);
  });
});
