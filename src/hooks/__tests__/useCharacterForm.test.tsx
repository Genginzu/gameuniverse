import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";

// Mock next-intl before importing the hook
vi.mock("next-intl", () => ({
  useLocale: () => "fr",
}));

// Mock i18n/routing
vi.mock("@/i18n/routing", () => ({
  routing: { locales: ["fr", "en"], defaultLocale: "fr" },
}));

// Static import — module resolved once for the entire file
import { useCharacterForm } from "@/hooks/useCharacterForm";

const originalFetch = globalThis.fetch;

const mockGames = [
  { id: "g1", title: "Super Mario Bros", slug: "super-mario-bros", coverImage: "/mario.png" },
  { id: "g2", title: "The Legend of Zelda", slug: "legend-of-zelda", coverImage: null },
];

function createSuccessFetch() {
  return vi.fn((url: string, options?: RequestInit) => {
    // Games list fetch (reference data for the form)
    if (typeof url === "string" && url.includes("/api/admin/games")) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            games: mockGames.map((g) => ({
              id: g.id,
              slug: g.slug,
              title: g.title,
              coverImage: g.coverImage,
            })),
            pagination: { currentPage: 1, totalPages: 1, totalCount: 2, limit: 100 },
          }),
      });
    }
    // Characters list fetch
    if (typeof url === "string" && url.includes("/api/admin/characters")) {
      if (options?.method === "POST" || options?.method === "PUT") {
        return Promise.resolve({
          ok: true,
          status: options.method === "POST" ? 201 : 200,
          json: () =>
            Promise.resolve({
              message: `Character ${options.method === "POST" ? "created" : "updated"} successfully`,
              character: { id: "new-id", slug: "test-char" },
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ characters: [], pagination: {} }),
      });
    }
    // POST/PUT character
    if (options?.method === "POST" || options?.method === "PUT") {
      return Promise.resolve({
        ok: true,
        status: options.method === "POST" ? 201 : 200,
        json: () =>
          Promise.resolve({
            message: `Character ${options.method === "POST" ? "created" : "updated"} successfully`,
            character: { id: "new-id", slug: "test-char" },
          }),
      });
    }
    return Promise.resolve({
      ok: true,
      status: 200,
      json: () => Promise.resolve({}),
    });
  }) as unknown as typeof fetch;
}

describe("useCharacterForm", () => {
  beforeEach(() => {
    globalThis.fetch = createSuccessFetch();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("should initialize with default values in create mode", () => {
    const { result } = renderHook(() => useCharacterForm("create"));

    expect(result.current.form.getValues("slug")).toBe("");
    expect(result.current.form.getValues("translations")).toHaveLength(2);
    expect(result.current.form.getValues("games")).toEqual([]);
    expect(result.current.form.getValues("media")).toEqual([]);
    expect(result.current.isSubmitting).toBe(false);
    expect(result.current.submitError).toBeNull();
  });

  it("loads only roles in create mode: pickers search games and characters on demand", async () => {
    const { result } = renderHook(() => useCharacterForm("create"));

    await waitFor(() => {
      expect(result.current.loadingOptions).toBe(false);
    });

    const urls = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.map(
      ([url]) => url as string
    );
    expect(urls.some((url) => url.startsWith("/api/admin/roles"))).toBe(true);
    expect(urls.some((url) => url.startsWith("/api/admin/games"))).toBe(false);
    expect(urls.some((url) => url.startsWith("/api/admin/characters"))).toBe(false);
    expect(result.current.knownGames).toEqual([]);
    expect(result.current.knownCharacters).toEqual([]);
  });

  it("should handle options loading failure gracefully", async () => {
    globalThis.fetch = vi.fn(() =>
      Promise.resolve({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: "Server error" }),
      })
    ) as unknown as typeof fetch;

    const { result } = renderHook(() => useCharacterForm("create"));

    await waitFor(() => {
      expect(result.current.loadingOptions).toBe(false);
    });

    // Should gracefully degrade — empty list, no crash
    expect(result.current.availableRoles).toEqual([]);
    expect(result.current.knownGames).toEqual([]);
  });

  it("should submit character in create mode", async () => {
    const { result } = renderHook(() => useCharacterForm("create"));

    await waitFor(() => {
      expect(result.current.loadingOptions).toBe(false);
    });

    await act(async () => {
      await result.current.submitCharacter({
        slug: "test-character",
        translations: [{ language_code: "fr", name: "Test" }],
        games: [],
        media: [],
      });
    });

    const calls = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls;
    const postCalls = calls.filter(
      (call) => (call as unknown[])[1] && ((call as unknown[])[1] as RequestInit).method === "POST"
    );
    expect(postCalls.length).toBe(1);
    expect((postCalls[0] as unknown[])[0]).toContain("/api/admin/characters");

    expect(result.current.isSubmitting).toBe(false);
    expect(result.current.submitError).toBeNull();
  });

  it("should submit character in edit mode", async () => {
    const { result } = renderHook(() => useCharacterForm("edit", undefined, "char-123"));

    await waitFor(() => {
      expect(result.current.loadingOptions).toBe(false);
    });

    await act(async () => {
      await result.current.submitCharacter({
        slug: "updated-character",
        translations: [{ language_code: "fr", name: "Updated" }],
        games: [],
        media: [],
      });
    });

    const calls = (globalThis.fetch as unknown as ReturnType<typeof vi.fn>).mock.calls;
    const putCalls = calls.filter(
      (call) => (call as unknown[])[1] && ((call as unknown[])[1] as RequestInit).method === "PUT"
    );
    expect(putCalls.length).toBe(1);
    expect((putCalls[0] as unknown[])[0]).toContain("/api/admin/characters/char-123");
  });

  it("should throw on submit error with correct message", async () => {
    globalThis.fetch = vi.fn((url: string, options?: RequestInit) => {
      if (options?.method === "POST") {
        return Promise.resolve({
          ok: false,
          status: 400,
          json: () => Promise.resolve({ error: "Character with this slug already exists" }),
        });
      }
      // Still return games/characters for the initial load
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ games: mockGames, characters: [], pagination: {} }),
      });
    }) as unknown as typeof fetch;

    const { result } = renderHook(() => useCharacterForm("create"));

    await waitFor(() => {
      expect(result.current.loadingOptions).toBe(false);
    });

    let caughtError: Error | null = null;
    try {
      await act(async () => {
        await result.current.submitCharacter({
          slug: "duplicate-slug",
          translations: [{ language_code: "fr", name: "Dup" }],
          games: [],
          media: [],
        });
      });
    } catch (err) {
      caughtError = err as Error;
    }

    expect(caughtError).toBeInstanceOf(Error);
    expect(caughtError?.message).toBe("Character with this slug already exists");
    expect(result.current.isSubmitting).toBe(false);
  });

  it("loads linked games and related characters with one batch request each", async () => {
    const assigned = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Old A",
        slug: "old-a",
        coverImage: null,
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        title: "Old B",
        slug: "old-b",
        coverImage: null,
      },
    ];
    const related = {
      id: "33333333-3333-4333-8333-333333333333",
      name: "Yennefer",
      slug: "yennefer",
      mainImage: null,
    };
    const listFetch = createSuccessFetch() as unknown as ReturnType<typeof vi.fn>;
    const fetchMock = vi.fn((url: string, options?: RequestInit) => {
      if (url.includes("/api/admin/games/summaries")) {
        return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ games: assigned }) });
      }
      if (url.includes("/api/admin/characters/summaries")) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({ characters: [related] }),
        });
      }
      return listFetch(url, options);
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const initialData = {
      slug: "c",
      translations: [{ language_code: "fr", name: "C" }],
      games: [
        { game_id: assigned[0].id, is_primary: true },
        { game_id: assigned[1].id, is_primary: false },
      ],
      relationships: [{ related_character_id: related.id, relationship_type: "ally" }],
      media: [],
    };
    const { result } = renderHook(() => useCharacterForm("edit", initialData as never, "char-1"));

    await waitFor(() => expect(result.current.loadingOptions).toBe(false));

    const gameCalls = fetchMock.mock.calls.filter(([url]) => url.includes("/games/summaries"));
    expect(gameCalls).toHaveLength(1);
    expect(gameCalls[0][0]).toContain(`ids=${assigned[0].id},${assigned[1].id}`);
    expect(result.current.knownGames.map((g) => g.id)).toEqual(assigned.map((g) => g.id));
    expect(result.current.knownCharacters).toEqual([related]);
  });

  it("remembers a picked game once", async () => {
    const { result } = renderHook(() => useCharacterForm("create"));
    await waitFor(() => expect(result.current.loadingOptions).toBe(false));

    act(() => {
      result.current.rememberGame(mockGames[0]);
      result.current.rememberGame(mockGames[0]);
    });

    expect(result.current.knownGames).toEqual([mockGames[0]]);
  });

  it("should reset form when initialData changes", async () => {
    const initialData = {
      slug: "initial-slug",
      background_color: "#ff0000",
      main_image_url: "",
      background_image_url: "",
      translations: [
        { language_code: "fr", name: "Initial", role: "", description: "", biography: "" },
      ],
      games: [],
      media: [],
    };

    const { result, rerender } = renderHook(
      ({ data }) => useCharacterForm("edit", data, "char-1"),
      { initialProps: { data: initialData } }
    );

    expect(result.current.form.getValues("slug")).toBe("initial-slug");

    const updatedData = { ...initialData, slug: "updated-slug" };
    rerender({ data: updatedData });

    await waitFor(() => {
      expect(result.current.form.getValues("slug")).toBe("updated-slug");
    });
  });
});
