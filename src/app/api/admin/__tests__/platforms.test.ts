/**
 * Tests for admin platforms API route (GET list + POST create)
 * Tests CRUD, duplicate slug (409), validation (400), non-admin (403).
 */

import { describe, test, expect, beforeEach, vi } from "vitest";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

// --- Mock setup ---
const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });
let mockSupabaseFrom: any;
let mockRpc: any;

vi.mock("@/lib/supabase-server", () => ({
  createRouteHandlerClient: () =>
    Promise.resolve({
      from: (table: string) => {
        if (mockSupabaseFrom) return mockSupabaseFrom(table);
        return {};
      },
      rpc: (name: string) => {
        if (mockRpc) return mockRpc(name);
        return Promise.resolve({ data: [], error: null });
      },
    }),
}));

const { GET, POST } = await import("@/app/api/admin/platforms/route");

function makeRequest(url: string, init?: RequestInit) {
  return new Request(url, init) as unknown as import("next/server").NextRequest;
}

const samplePlatform = {
  id: "plat-uuid-1",
  slug: "playstation-5",
  icon_url: null,
  platform_translations: [
    { platform_id: "plat-uuid-1", language_code: "fr", name: "PlayStation 5", abbreviation: "PS5" },
    { platform_id: "plat-uuid-1", language_code: "en", name: "PlayStation 5", abbreviation: "PS5" },
  ],
};

describe("Admin Platforms API — GET + POST", () => {
  beforeEach(() => {
    mockSupabaseFrom = null;
    mockRpc = null;
  });

  // =====================
  // GET /api/admin/platforms
  // =====================
  describe("GET /api/admin/platforms", () => {
    test("returns 401 when signed out", async () => {
      routeEnv.signOut();

      const res = await GET(makeRequest("http://localhost/api/admin/platforms"));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Authentication required", code: "unauthorized" });
    });

    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");

      const res = await GET(makeRequest("http://localhost/api/admin/platforms"));
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
    });

    test("returns 400 for invalid query parameters", async () => {
      const res = await GET(makeRequest("http://localhost/api/admin/platforms?page=0"));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Invalid query parameters");
    });

    test("returns platforms with pagination structure and SQL-grouped game counts", async () => {
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            select: vi.fn((_cols: string, opts?: { head?: boolean }) => {
              if (opts?.head) {
                return Promise.resolve({ count: 1, error: null });
              }
              return {
                order: vi.fn(() => ({
                  range: vi.fn(() => Promise.resolve({ data: [samplePlatform], error: null })),
                })),
              };
            }),
          };
        }
        return {};
      });
      mockRpc = vi.fn(() =>
        Promise.resolve({
          data: [
            { facet: "platform", ref_id: "plat-uuid-1", game_count: 49691 },
            { facet: "genre", ref_id: "plat-uuid-1", game_count: 7 },
          ],
          error: null,
        })
      );

      const res = await GET(makeRequest("http://localhost/api/admin/platforms"));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body).toHaveProperty("platforms");
      expect(body).toHaveProperty("pagination");
      expect(body.pagination).toHaveProperty("currentPage");
      expect(body.pagination).toHaveProperty("totalPages");
      expect(body.pagination).toHaveProperty("totalCount");
      expect(body.platforms).toHaveLength(1);
      expect(body.platforms[0].slug).toBe("playstation-5");
      expect(body.platforms[0].gameCount).toBe(49691);
      expect(body.platforms[0].translations).toHaveLength(2);
      expect(mockRpc).toHaveBeenCalledWith("get_game_filter_counts");
    });

    test("sorts by name with the same fallback as the display (EN name when FR is missing)", async () => {
      const rows = [
        {
          id: "p-xbox",
          slug: "a-xbox",
          icon_url: null,
          platform_translations: [
            { platform_id: "p-xbox", language_code: "en", name: "Xbox", abbreviation: null },
          ],
        },
        {
          id: "p-amiga",
          slug: "z-amiga",
          icon_url: null,
          platform_translations: [
            { platform_id: "p-amiga", language_code: "en", name: "Amiga", abbreviation: null },
          ],
        },
      ];
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn((_cols: string, opts?: { head?: boolean }) => {
          if (opts?.head) return Promise.resolve({ count: 2, error: null });
          return Promise.resolve({ data: rows, error: null });
        }),
      }));

      const res = await GET(
        makeRequest("http://localhost/api/admin/platforms?sort_by=name&sort_order=asc&locale=fr")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.platforms.map((p: { slug: string }) => p.slug)).toEqual(["z-amiga", "a-xbox"]);
    });

    test("searches translation names and abbreviations in every language", async () => {
      const translationOr = vi.fn(() =>
        Promise.resolve({ data: [{ platform_id: "p1" }, { platform_id: "p1" }], error: null })
      );
      const platformOr = vi.fn();
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platform_translations") {
          return { select: vi.fn(() => ({ or: translationOr, eq: vi.fn() })) };
        }
        return {
          select: vi.fn((_cols: string, opts?: { head?: boolean }) => ({
            or: platformOr.mockImplementation(() =>
              opts?.head
                ? Promise.resolve({ count: 1, error: null })
                : {
                    order: vi.fn(() => ({
                      range: vi.fn(() => Promise.resolve({ data: [], error: null })),
                    })),
                  }
            ),
          })),
        };
      });

      const res = await GET(makeRequest("http://localhost/api/admin/platforms?search=PS5"));
      expect(res.status).toBe(200);
      expect(translationOr).toHaveBeenCalledWith(
        'name.ilike."%PS5%",abbreviation.ilike."%PS5%"'
      );
      expect(platformOr).toHaveBeenCalledWith('slug.ilike."%PS5%",id.in.(p1)');
    });

    test("returns 500 when count query fails", async () => {
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn((_cols: string, opts?: { head?: boolean }) => {
          if (opts?.head) {
            return Promise.resolve({ count: null, error: { message: "DB error" } });
          }
          return {
            order: vi.fn(() => ({
              range: vi.fn(() => Promise.resolve({ data: [], error: null })),
            })),
          };
        }),
      }));

      const res = await GET(makeRequest("http://localhost/api/admin/platforms"));
      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.error).toBe("Failed to count platforms");
    });

    test("returns 500 when data query fails", async () => {
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn((_cols: string, opts?: { head?: boolean }) => {
          if (opts?.head) {
            return Promise.resolve({ count: 0, error: null });
          }
          return {
            order: vi.fn(() => ({
              range: vi.fn(() => Promise.resolve({ data: null, error: { message: "DB error" } })),
            })),
          };
        }),
      }));

      const res = await GET(makeRequest("http://localhost/api/admin/platforms"));
      expect(res.status).toBe(500);
      const body = await res.json();
      expect(body.error).toBe("Failed to fetch platforms");
    });
  });

  // =====================
  // POST /api/admin/platforms
  // =====================
  describe("POST /api/admin/platforms", () => {
    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");

      const res = await POST(
        makeRequest("http://localhost/api/admin/platforms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: "ps5",
            translations: [{ language_code: "fr", name: "PS5" }],
          }),
        })
      );
      expect(res.status).toBe(403);
    });

    test("returns 400 for invalid input (missing slug)", async () => {
      const res = await POST(
        makeRequest("http://localhost/api/admin/platforms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ translations: [{ language_code: "fr", name: "PS5" }] }),
        })
      );
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBe("Invalid request body");
      expect(body.code).toBe("validation");
    });

    test("returns 400 for invalid input (no translations with name)", async () => {
      const res = await POST(
        makeRequest("http://localhost/api/admin/platforms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ slug: "ps5", translations: [] }),
        })
      );
      expect(res.status).toBe(400);
    });

    test("creates platform successfully", async () => {
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({
                    data: { id: "new-uuid", slug: "ps5", icon_url: null },
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        if (table === "platform_translations") {
          return { insert: vi.fn(() => Promise.resolve({ error: null })) };
        }
        return {};
      });

      const res = await POST(
        makeRequest("http://localhost/api/admin/platforms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: "ps5",
            translations: [{ language_code: "fr", name: "PlayStation 5" }],
          }),
        })
      );
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.platform.slug).toBe("ps5");
      expect(body.platform.gameCount).toBe(0);
      expect(body.platform.translations).toHaveLength(1);
    });

    test("stores only the translations that carry a name", async () => {
      const translationInsert = vi.fn((_rows: unknown) => Promise.resolve({ error: null }));
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({
                    data: { id: "new-uuid", slug: "amiga", icon_url: "mdi:desktop-classic" },
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        return { insert: translationInsert };
      });

      const res = await POST(
        makeRequest("http://localhost/api/admin/platforms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: "amiga",
            iconUrl: "mdi:desktop-classic",
            translations: [
              { language_code: "fr", name: "", abbreviation: "" },
              { language_code: "en", name: " Amiga ", abbreviation: "" },
            ],
          }),
        })
      );
      expect(res.status).toBe(201);
      expect(translationInsert).toHaveBeenCalledWith([
        { platform_id: "new-uuid", language_code: "en", name: "Amiga", abbreviation: null },
      ]);
      const body = await res.json();
      expect(body.platform.iconUrl).toBe("mdi:desktop-classic");
    });

    test("returns 409 when slug already exists", async () => {
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({ data: null, error: { code: "23505", message: "duplicate" } })
                ),
              })),
            })),
          };
        }
        return {};
      });

      const res = await POST(
        makeRequest("http://localhost/api/admin/platforms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: "ps5",
            translations: [{ language_code: "fr", name: "PlayStation 5" }],
          }),
        })
      );
      expect(res.status).toBe(409);
      const body = await res.json();
      expect(body.error).toContain("already exists");
    });

    test("returns 500 and cleans up when translation insert fails", async () => {
      const deleteMock = vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ error: null })) }));

      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            insert: vi.fn(() => ({
              select: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({
                    data: { id: "new-uuid", slug: "ps5", icon_url: null },
                    error: null,
                  })
                ),
              })),
            })),
            delete: deleteMock,
          };
        }
        if (table === "platform_translations") {
          return { insert: vi.fn(() => Promise.resolve({ error: { message: "DB error" } })) };
        }
        return {};
      });

      const res = await POST(
        makeRequest("http://localhost/api/admin/platforms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slug: "ps5",
            translations: [{ language_code: "fr", name: "PlayStation 5" }],
          }),
        })
      );
      expect(res.status).toBe(500);
      expect(deleteMock).toHaveBeenCalled();
    });
  });
});
