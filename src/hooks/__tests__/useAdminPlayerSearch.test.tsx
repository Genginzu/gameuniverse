import { describe, it, expect, afterEach, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

import { useAdminPlayerSearch } from "@/hooks/useAdminPlayerSearch";
import { createSWRWrapper } from "@/test-helpers/swr-wrapper";

const originalFetch = globalThis.fetch;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function playersFor(url: string) {
  const term = new URL(url, "http://localhost").searchParams.get("q") ?? "";
  return [{ id: `id-${term}`, username: term, avatarUrl: null }];
}

function renderSearch(initialQuery: string) {
  return renderHook(({ query }) => useAdminPlayerSearch(query), {
    initialProps: { query: initialQuery },
    wrapper: createSWRWrapper(),
  });
}

describe("useAdminPlayerSearch", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns nothing and does not fetch for an empty query", () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { result } = renderSearch("   ");

    expect(result.current).toEqual({ players: [], isLoading: false, error: undefined });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("debounces the term then returns the matching players", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
      jsonResponse({ players: playersFor(String(input)) })
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { result, rerender } = renderSearch("");
    rerender({ query: "ali" });

    expect(result.current.isLoading).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    await waitFor(() => expect(result.current.players.map((p) => p.username)).toEqual(["ali"]));
    expect(String(fetchMock.mock.calls[0][0])).toBe("/api/admin/achievements/players/search?q=ali");
  });

  it("keeps the newest term's players when an older answer arrives late", async () => {
    let releaseOld: (() => void) | undefined;
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("q=al")) await new Promise<void>((resolve) => (releaseOld = resolve));
      return jsonResponse({ players: playersFor(url) });
    }) as unknown as typeof fetch;

    const { result, rerender } = renderSearch("al");
    await waitFor(() => expect(releaseOld).toBeDefined());
    rerender({ query: "alice" });

    await waitFor(() => expect(result.current.players.map((p) => p.username)).toEqual(["alice"]));
    releaseOld?.();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(result.current.players.map((p) => p.username)).toEqual(["alice"]);
  });

  it("exposes a failed search as an error", async () => {
    globalThis.fetch = vi.fn(async () =>
      jsonResponse({ error: "boom", code: "internal" }, 500)
    ) as unknown as typeof fetch;

    const { result } = renderSearch("bob");

    await waitFor(() => expect(result.current.error).toBeDefined());
    expect(result.current.players).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });
});
