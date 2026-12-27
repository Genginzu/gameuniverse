import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

const mockRevalidateGamePages = vi.fn();
const slugsClient = {
  from: vi.fn(() => ({
    select: vi.fn(() => ({
      in: vi.fn(async () => ({ data: [{ slug: "a" }, { slug: "b" }], error: null })),
    })),
  })),
};

vi.mock("@/lib/supabase-server", () => ({
  createServerClient: vi.fn(async () => slugsClient),
  createRouteHandlerClient: vi.fn(async () => slugsClient),
}));
vi.mock("@/lib/isr/revalidatePages", () => ({
  revalidateGamePages: (...args: unknown[]) => mockRevalidateGamePages(...args),
}));

type RouteClient = Parameters<
  typeof import("@/lib/realtime-updates").verifyGameDeletionConsistency
>[1];

/** Client whose `table` returns `rows`, recording every `from()` call. */
function clientWithRows(rowsByTable: Record<string, Record<string, string>[]> = {}) {
  const from = vi.fn((table: string) => ({
    select: () => ({
      in: () => ({
        limit: async () => ({ data: rowsByTable[table] ?? [], error: null }),
      }),
    }),
  }));
  return { client: { from } as unknown as RouteClient, from };
}

describe("realtime-updates", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockRevalidateGamePages.mockClear();
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe("invalidateGameCache", () => {
    it("revalidates the pages of the games' slugs", async () => {
      const { invalidateGameCache } = await import("@/lib/realtime-updates");
      await invalidateGameCache(["game-1", "game-2"]);
      expect(mockRevalidateGamePages).toHaveBeenCalledWith(["a", "b"]);
    });

    it("does nothing for an empty list", async () => {
      const { invalidateGameCache } = await import("@/lib/realtime-updates");
      await invalidateGameCache([]);
      expect(mockRevalidateGamePages).not.toHaveBeenCalled();
    });
  });

  describe("verifyGameDeletionConsistency", () => {
    it("checks every table once for the whole id list", async () => {
      const { verifyGameDeletionConsistency } = await import("@/lib/realtime-updates");
      const { client, from } = clientWithRows();

      const ids = Array.from({ length: 50 }, (_, i) => `game-${i}`);
      const result = await verifyGameDeletionConsistency(ids, client);

      expect(result).toEqual({ isConsistent: true, inconsistencies: [] });
      expect(from).toHaveBeenCalledTimes(8);
    });

    it("reports games and related rows still present", async () => {
      const { verifyGameDeletionConsistency } = await import("@/lib/realtime-updates");
      const { client } = clientWithRows({
        games: [{ id: "game-1" }],
        game_videos: [{ game_id: "game-2" }],
      });

      const result = await verifyGameDeletionConsistency(["game-1", "game-2"], client);

      expect(result.isConsistent).toBe(false);
      expect(result.inconsistencies).toEqual([
        "Game game-1 still exists in games table",
        "Game game-2 still has data in game_videos",
      ]);
    });

    it("returns inconsistent when a query fails", async () => {
      const { verifyGameDeletionConsistency } = await import("@/lib/realtime-updates");
      const client = {
        from: vi.fn(() => {
          throw new Error("Database error");
        }),
      } as unknown as RouteClient;

      const result = await verifyGameDeletionConsistency(["game-123"], client);

      expect(result.isConsistent).toBe(false);
      expect(result.inconsistencies[0]).toContain("Error during consistency check");
    });
  });
});
