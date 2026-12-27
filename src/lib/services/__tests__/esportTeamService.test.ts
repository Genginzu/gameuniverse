import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));

type Chain = {
  table: string;
  filters: Array<{ op: string; col: string; value: unknown }>;
  result: { data: unknown; error: unknown };
};

let lastChain: Chain;

function buildChain(table: string, result: { data: unknown; error: unknown }) {
  lastChain = { table, filters: [], result };
  const proxy: Record<string, unknown> = {};

  for (const m of ["select", "order", "limit", "or", "not"]) {
    proxy[m] = (...args: unknown[]) => {
      lastChain.filters.push({ op: m, col: String(args[0] ?? ""), value: args[1] });
      return proxy;
    };
  }
  proxy.ilike = (col: string, value: string) => {
    lastChain.filters.push({ op: "ilike", col, value });
    return proxy;
  };
  proxy.eq = (col: string, value: unknown) => {
    lastChain.filters.push({ op: "eq", col, value });
    // For team detail, .eq() is not the terminal call (it's .limit() after).
    // The chain is awaited at the very end via the proxy's then.
    return proxy;
  };
  proxy.then = (onFulfilled: (v: { data: unknown; error: unknown }) => unknown) =>
    Promise.resolve(result).then(onFulfilled);

  return proxy;
}

const mockFrom = vi.fn();

vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({ from: (table: string) => mockFrom(table) }),
}));

function makeTeamRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "uuid-team-1",
    pandascore_id: 1,
    name: "T1",
    slug: "t1",
    acronym: "T1",
    image_url: "https://t1.png",
    location: "KR",
    game: "League of Legends",
    ...overrides,
  };
}

function makePlayerRosterRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "uuid-player-1",
    pandascore_id: 10,
    name: "Faker",
    first_name: "Sang-hyeok",
    last_name: "Lee",
    image_url: "https://faker.png",
    role: "Mid",
    nationality: "KR",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
});

describe("esportTeamService (DB-backed)", () => {
  async function loadService() {
    return import("@/lib/services/esportTeamService");
  }

  it("maps the team list correctly from DB rows", async () => {
    mockFrom
      .mockReturnValueOnce(buildChain("esport_teams", { data: [makeTeamRow()], error: null }))
      .mockReturnValueOnce(buildChain("esport_matches", { data: [], error: null }));
    const { getTeamsList } = await loadService();
    const teams = await getTeamsList();

    expect(teams).toHaveLength(1);
    expect(teams[0]).toEqual({
      id: 1,
      name: "T1",
      slug: "t1",
      acronym: "T1",
      imageUrl: "https://t1.png",
      location: "KR",
      game: "League of Legends",
      playerCount: 0,
      rosterPreview: [],
      recentForm: [],
    });
  });

  it("adds roster preview and recent form to each listed team", async () => {
    mockFrom
      .mockReturnValueOnce(
        buildChain("esport_teams", {
          data: [
            makeTeamRow({
              esport_players: [
                { pandascore_id: 11, name: "Zeus", image_url: null },
                { pandascore_id: 10, name: "Faker", image_url: "https://faker.png" },
                { pandascore_id: null, name: "Ghost", image_url: null },
              ],
            }),
          ],
          error: null,
        })
      )
      .mockReturnValueOnce(
        buildChain("esport_matches", {
          data: [
            { opponent1_id: "uuid-team-1", opponent2_id: "uuid-x", winner_id: "uuid-team-1" },
            { opponent1_id: "uuid-x", opponent2_id: "uuid-team-1", winner_id: "uuid-x" },
          ],
          error: null,
        })
      );
    const { getTeamsList } = await loadService();
    const [team] = await getTeamsList();

    expect(team.playerCount).toBe(2);
    expect(team.rosterPreview.map((p) => p.name)).toEqual(["Faker", "Zeus"]);
    expect(team.recentForm).toEqual(["win", "loss"]);
  });

  it("keeps the list when the recent form query fails", async () => {
    mockFrom
      .mockReturnValueOnce(buildChain("esport_teams", { data: [makeTeamRow()], error: null }))
      .mockReturnValueOnce(buildChain("esport_matches", { data: null, error: new Error("boom") }));
    const { getTeamsList } = await loadService();
    const teams = await getTeamsList();
    expect(teams).toHaveLength(1);
    expect(teams[0].recentForm).toEqual([]);
  });

  it("filters out teams without pandascore_id", async () => {
    mockFrom
      .mockReturnValueOnce(
        buildChain("esport_teams", {
          data: [makeTeamRow(), makeTeamRow({ pandascore_id: null, name: "Ghost" })],
          error: null,
        })
      )
      .mockReturnValueOnce(buildChain("esport_matches", { data: [], error: null }));
    const { getTeamsList } = await loadService();
    const teams = await getTeamsList();
    expect(teams).toHaveLength(1);
    expect(teams[0].name).toBe("T1");
  });

  it("applies a name search via ilike", async () => {
    mockFrom.mockReturnValueOnce(buildChain("esport_teams", { data: [], error: null }));
    const { getTeamsList } = await loadService();
    await getTeamsList({ search: "fnatic" });
    expect(lastChain.filters.some((f) => f.op === "ilike" && f.col === "name")).toBe(true);
  });

  it("caches the team list across calls", async () => {
    mockFrom.mockReturnValue(buildChain("esport_teams", { data: [makeTeamRow()], error: null }));
    const { getTeamsList } = await loadService();
    await getTeamsList();
    await getTeamsList();
    expect(mockFrom).toHaveBeenCalledTimes(2);
  });

  it("fetches team detail with its roster, former players, titles and form", async () => {
    const byTable: Record<string, { data: unknown; error: unknown }> = {
      esport_teams: { data: [makeTeamRow()], error: null },
      esport_players: { data: [makePlayerRosterRow()], error: null },
      esport_player_team_history: {
        data: [
          {
            started_at: "2025-01-01T00:00:00Z",
            ended_at: "2025-06-01T00:00:00Z",
            esport_players: {
              pandascore_id: 20,
              name: "Bang",
              image_url: null,
              role: "ADC",
              nationality: "KR",
            },
          },
          {
            started_at: "2024-01-01T00:00:00Z",
            ended_at: "2024-06-01T00:00:00Z",
            esport_players: makePlayerRosterRow(),
          },
        ],
        error: null,
      },
      esport_tournaments: {
        data: [
          {
            id: "tour-1",
            name: "Worlds",
            league_name: "LoL",
            serie_name: "2024",
            league_image_url: null,
            tier: "s",
            prizepool: null,
            end_at: "2024-11-02T00:00:00Z",
          },
        ],
        error: null,
      },
      esport_matches: {
        data: [{ opponent1_id: "uuid-team-1", opponent2_id: "uuid-x", winner_id: "uuid-team-1" }],
        error: null,
      },
    };
    mockFrom.mockImplementation((table: string) => buildChain(table, byTable[table]));

    const { getTeamDetail } = await loadService();
    const detail = await getTeamDetail(1);

    expect(detail).not.toBeNull();
    expect(detail?.name).toBe("T1");
    expect(detail?.players).toHaveLength(1);
    expect(detail?.formerPlayers.map((p) => p.name)).toEqual(["Bang"]);
    expect(detail?.titles[0].name).toBe("Worlds");
    expect(detail?.recentForm).toEqual(["win"]);
    expect(detail?.players[0]).toEqual({
      id: 10,
      name: "Faker",
      firstName: "Sang-hyeok",
      lastName: "Lee",
      imageUrl: "https://faker.png",
      role: "Mid",
      nationality: "KR",
    });
  });

  it("returns null when the team is not found", async () => {
    mockFrom.mockReturnValueOnce(buildChain("esport_teams", { data: [], error: null }));
    const { getTeamDetail } = await loadService();
    const detail = await getTeamDetail(999);
    expect(detail).toBeNull();
  });

  it("throws on DB error", async () => {
    mockFrom.mockReturnValueOnce(
      buildChain("esport_teams", { data: null, error: new Error("DB failure") })
    );
    const { getTeamsList } = await loadService();
    await expect(getTeamsList()).rejects.toThrow();
  });
});
