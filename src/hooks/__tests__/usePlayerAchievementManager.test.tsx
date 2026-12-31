import { describe, it, expect, afterEach, vi } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

import { usePlayerAchievementManager } from "@/hooks/usePlayerAchievementManager";
import { PlayerAchievementActionError } from "@/lib/utils/playerAchievementAction";
import { createSWRWrapper } from "@/test-helpers/swr-wrapper";

const originalFetch = globalThis.fetch;

const alice = { id: "u1", username: "alice", avatarUrl: null };
const bob = { id: "u2", username: "bob", avatarUrl: null };

const unlockedByUser: Record<string, unknown[]> = {
  u1: [{ key: "first_game", unlockedAt: "2026-01-01T00:00:00Z", xpAwarded: 10 }],
  u2: [{ key: "reviewer", unlockedAt: "2026-02-01T00:00:00Z", xpAwarded: 20 }],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function mockFetch(handler?: (url: string, init?: RequestInit) => Response | undefined) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const handled = handler?.(url, init);
    if (handled) return handled;
    if (!init?.method) {
      const userId = new URL(url, "http://localhost").searchParams.get("userId") ?? "";
      return jsonResponse({ achievements: unlockedByUser[userId] ?? [] });
    }
    return jsonResponse({ success: true }, init.method === "POST" ? 201 : 200);
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

function renderManager() {
  return renderHook(() => usePlayerAchievementManager(), { wrapper: createSWRWrapper() });
}

describe("usePlayerAchievementManager", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("does not fetch anything before a player is selected", () => {
    const fetchMock = mockFetch();
    const { result } = renderManager();

    expect(result.current.selectedPlayer).toBeNull();
    expect(result.current.unlockedAchievements).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads the selected player's achievements with their unlock date", async () => {
    mockFetch();
    const { result } = renderManager();

    act(() => result.current.selectPlayer(alice));

    await waitFor(() => expect(result.current.unlockedAchievements).toHaveLength(1));
    expect(result.current.unlockedAchievements[0]).toEqual(unlockedByUser.u1[0]);
  });

  it("never shows a previous player's slow answer after switching players", async () => {
    let releaseAlice: (() => void) | undefined;
    const slowFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("userId=u1")) {
        await new Promise<void>((resolve) => (releaseAlice = resolve));
      }
      const userId = new URL(url, "http://localhost").searchParams.get("userId") ?? "";
      return jsonResponse({ achievements: unlockedByUser[userId] ?? [] });
    });
    globalThis.fetch = slowFetch as unknown as typeof fetch;

    const { result } = renderManager();
    act(() => result.current.selectPlayer(alice));
    act(() => result.current.selectPlayer(bob));

    await waitFor(() =>
      expect(result.current.unlockedAchievements.map((entry) => entry.key)).toEqual(["reviewer"])
    );
    await act(async () => releaseAlice?.());

    expect(result.current.selectedPlayer).toEqual(bob);
    expect(result.current.unlockedAchievements.map((entry) => entry.key)).toEqual(["reviewer"]);
  });

  it("exposes the load error instead of an empty list", async () => {
    mockFetch((_url, init) =>
      init?.method ? undefined : jsonResponse({ error: "boom", code: "internal" }, 500)
    );
    const { result } = renderManager();

    act(() => result.current.selectPlayer(alice));

    await waitFor(() => expect(result.current.achievementsError).toBeDefined());
    expect(result.current.unlockedAchievements).toEqual([]);
  });

  it("assigns an achievement then reloads the player's achievements", async () => {
    const fetchMock = mockFetch();
    const { result } = renderManager();
    act(() => result.current.selectPlayer(alice));
    await waitFor(() => expect(result.current.achievementsLoading).toBe(false));

    await act(async () => {
      await result.current.assignAchievement("reviewer");
    });

    const post = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
    expect(post?.[0]).toBe("/api/admin/achievements/players");
    expect(JSON.parse(String(post?.[1]?.body))).toEqual({
      userId: "u1",
      achievementKey: "reviewer",
    });
    const reads = fetchMock.mock.calls.filter(([, init]) => !init?.method);
    expect(reads.length).toBeGreaterThanOrEqual(2);
  });

  it("revokes with DELETE and reports a not-assigned refusal", async () => {
    mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? jsonResponse({ error: "nope", code: "not_found", reason: "not_assigned" }, 404)
        : undefined
    );
    const { result } = renderManager();
    act(() => result.current.selectPlayer(alice));
    await waitFor(() => expect(result.current.achievementsLoading).toBe(false));

    let caught: unknown;
    await act(async () => {
      caught = await result.current.revokeAchievement("first_game").catch((error) => error);
    });

    expect(caught).toBeInstanceOf(PlayerAchievementActionError);
    expect((caught as PlayerAchievementActionError).failure).toBe("not_assigned");
  });

  it("rejects an action when no player is selected", async () => {
    mockFetch();
    const { result } = renderManager();

    await expect(result.current.assignAchievement("first_game")).rejects.toThrow(
      "No player selected"
    );
  });
});
