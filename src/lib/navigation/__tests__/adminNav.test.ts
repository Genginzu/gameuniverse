import { describe, it, expect } from "vitest";

import { resolveAdminActiveNav } from "@/lib/navigation";

describe("resolveAdminActiveNav", () => {
  it("lights the most specific link and its category", () => {
    expect(resolveAdminActiveNav("/admin/achievements/players")).toEqual({
      activeHref: "/admin/achievements/players",
      activeCategoryKey: "players",
    });
  });

  it("keeps a link active on its sub-pages", () => {
    expect(resolveAdminActiveNav("/admin/games/42/edit")).toEqual({
      activeHref: "/admin/games",
      activeCategoryKey: "games",
    });
  });

  it("returns no active link outside the admin navigation", () => {
    expect(resolveAdminActiveNav("/admin")).toEqual({ activeHref: null, activeCategoryKey: null });
  });
});
