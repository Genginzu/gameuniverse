import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: vi.fn() }));

import { buildRecentForm, getRecentFormByTeam } from "@/lib/services/esportTeamFormService";

describe("buildRecentForm", () => {
  it("maps wins, losses and draws per team, newest first", () => {
    const form = buildRecentForm(
      [
        { opponent1_id: "a", opponent2_id: "b", winner_id: "a" },
        { opponent1_id: "b", opponent2_id: "a", winner_id: "b" },
        { opponent1_id: "a", opponent2_id: "c", winner_id: null },
      ],
      ["a", "b"]
    );

    expect(form.get("a")).toEqual(["win", "loss", "draw"]);
    expect(form.get("b")).toEqual(["loss", "win"]);
    expect(form.has("c")).toBe(false);
  });

  it("caps each team's results at the requested length", () => {
    const rows = Array.from({ length: 8 }, () => ({
      opponent1_id: "a",
      opponent2_id: "z",
      winner_id: "a",
    }));
    expect(buildRecentForm(rows, ["a"], 5).get("a")).toHaveLength(5);
  });
});

describe("getRecentFormByTeam", () => {
  it("skips the query when there is no team", async () => {
    const form = await getRecentFormByTeam([]);
    expect(form.size).toBe(0);
  });
});
