import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/logger", () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const { removeAchievementFromPlayers } =
  await import("@/lib/services/admin-achievements/achievementRemoval");
const { computeLevel } = await import("@/lib/services/levelSystem");

interface FakeDb {
  holders: string[];
  xp: Record<string, number>;
}

function fakeClient(db: FakeDb) {
  const calls = {
    deletedKey: null as string | null,
    upserts: [] as { user_id: string; xp_total: number }[],
    levels: [] as { level: number; ids: string[] }[],
  };
  const from = (table: string) => {
    if (table === "player_achievements") {
      return {
        select: () => ({
          eq: () => ({
            order: () => ({
              range: (start: number, end: number) =>
                Promise.resolve({
                  data: db.holders.slice(start, end + 1).map((user_id) => ({ user_id })),
                  error: null,
                }),
            }),
          }),
        }),
        delete: () => ({
          eq: (_column: string, key: string) => {
            calls.deletedKey = key;
            return Promise.resolve({ error: null });
          },
        }),
      };
    }
    if (table === "player_xp") {
      return {
        select: () => ({
          in: (_column: string, ids: string[]) =>
            Promise.resolve({
              data: ids
                .filter((id) => id in db.xp)
                .map((user_id) => ({ user_id, xp_total: db.xp[user_id] })),
              error: null,
            }),
        }),
        upsert: (rows: { user_id: string; xp_total: number }[]) => {
          calls.upserts.push(...rows);
          return Promise.resolve({ error: null });
        },
      };
    }
    return {
      update: ({ level }: { level: number }) => ({
        in: (_column: string, ids: string[]) => {
          calls.levels.push({ level, ids });
          return Promise.resolve({ error: null });
        },
      }),
    };
  };
  return { client: { from } as never, calls };
}

describe("removeAchievementFromPlayers", () => {
  it("does nothing when no player holds the achievement", async () => {
    const { client, calls } = fakeClient({ holders: [], xp: {} });
    expect(await removeAchievementFromPlayers(client, "library_1", 10)).toBe(0);
    expect(calls.deletedKey).toBeNull();
    expect(calls.upserts).toEqual([]);
  });

  it("deletes the unlocks and takes the XP back, clamped to 0, with the new levels", async () => {
    const { client, calls } = fakeClient({
      holders: ["u1", "u2", "u3"],
      xp: { u1: 500, u2: 30 },
    });

    expect(await removeAchievementFromPlayers(client, "library_10", 50)).toBe(3);
    expect(calls.deletedKey).toBe("library_10");
    expect(calls.upserts.map(({ user_id, xp_total }) => ({ user_id, xp_total }))).toEqual([
      { user_id: "u1", xp_total: 450 },
      { user_id: "u2", xp_total: 0 },
    ]);
    const levelOf = (id: string) => calls.levels.find((entry) => entry.ids.includes(id))?.level;
    expect(levelOf("u1")).toBe(computeLevel(450));
    expect(levelOf("u2")).toBe(computeLevel(0));
    expect(levelOf("u3")).toBeUndefined();
  });

  it("reads every holder past the 1000-row page cap", async () => {
    const holders = Array.from({ length: 1205 }, (_, i) => `u${i}`);
    const xp = Object.fromEntries(holders.map((id) => [id, 100]));
    const { client, calls } = fakeClient({ holders, xp });

    expect(await removeAchievementFromPlayers(client, "social_1", 10)).toBe(1205);
    expect(calls.upserts).toHaveLength(1205);
  });
});
