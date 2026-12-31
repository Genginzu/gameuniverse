/**
 * Tests for admin platforms [slug] API route (GET detail, PUT, DELETE)
 * Tests validation, not found (404), non-admin (403), cascade delete.
 */

import { describe, test, expect, beforeEach, vi } from "vitest";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

// --- Mock setup ---
const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });
let mockSupabaseFrom: any;

const samplePlatform = {
  id: "plat-uuid-1",
  slug: "playstation-5",
  icon_url: "https://example.com/ps5.png",
  platform_translations: [
    { platform_id: "plat-uuid-1", language_code: "fr", name: "PlayStation 5", abbreviation: "PS5" },
    { platform_id: "plat-uuid-1", language_code: "en", name: "PlayStation 5", abbreviation: "PS5" },
  ],
};

vi.mock("@/lib/supabase-server", () => ({
  createRouteHandlerClient: () =>
    Promise.resolve({
      from: (table: string) => {
        if (mockSupabaseFrom) return mockSupabaseFrom(table);
        return {};
      },
    }),
}));

const { GET, PUT, DELETE: DELETE_HANDLER } = await import("@/app/api/admin/platforms/[slug]/route");

function makeRequest(url: string, init?: RequestInit) {
  return new Request(url, init) as unknown as import("next/server").NextRequest;
}

function makeParams(slug: string) {
  return { params: Promise.resolve({ slug }) };
}

describe("Admin Platforms [slug] API", () => {
  beforeEach(() => {
    mockSupabaseFrom = null;
  });

  // =====================
  // GET
  // =====================
  describe("GET /api/admin/platforms/[slug]", () => {
    test("returns 401 when signed out", async () => {
      routeEnv.signOut();
      const res = await GET(
        makeRequest("http://localhost/api/admin/platforms/ps5"),
        makeParams("ps5")
      );
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Authentication required", code: "unauthorized" });
    });

    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");
      const res = await GET(
        makeRequest("http://localhost/api/admin/platforms/ps5"),
        makeParams("ps5")
      );
      expect(res.status).toBe(403);
    });

    test("returns platform with translations and gameCount", async () => {
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: samplePlatform, error: null })),
              })),
            })),
          };
        }
        if (table === "game_platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => Promise.resolve({ count: 3, error: null })),
            })),
          };
        }
        return {};
      });

      const res = await GET(
        makeRequest("http://localhost/api/admin/platforms/playstation-5"),
        makeParams("playstation-5")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.platform.slug).toBe("playstation-5");
      expect(body.platform.gameCount).toBe(3);
      expect(body.platform.translations).toHaveLength(2);
    });

    test("returns 404 when platform not found", async () => {
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() => Promise.resolve({ data: null, error: { code: "PGRST116" } })),
          })),
        })),
      }));

      const res = await GET(
        makeRequest("http://localhost/api/admin/platforms/nope"),
        makeParams("nope")
      );
      expect(res.status).toBe(404);
    });
  });

  // =====================
  // PUT
  // =====================
  describe("PUT /api/admin/platforms/[slug]", () => {
    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");
      const res = await PUT(
        makeRequest("http://localhost/api/admin/platforms/ps5", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ translations: [{ language_code: "fr", name: "PS5 Modifié" }] }),
        }),
        makeParams("ps5")
      );
      expect(res.status).toBe(403);
    });

    test("returns 400 for invalid input (empty translations)", async () => {
      const res = await PUT(
        makeRequest("http://localhost/api/admin/platforms/ps5", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ translations: [] }),
        }),
        makeParams("ps5")
      );
      expect(res.status).toBe(400);
    });

    test("returns 404 when platform does not exist", async () => {
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() => Promise.resolve({ data: null, error: { code: "PGRST116" } })),
          })),
        })),
      }));

      const res = await PUT(
        makeRequest("http://localhost/api/admin/platforms/nope", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ translations: [{ language_code: "fr", name: "Test" }] }),
        }),
        makeParams("nope")
      );
      expect(res.status).toBe(404);
    });

    test("updates platform translations successfully", async () => {
      const updatedPlatform = {
        ...samplePlatform,
        platform_translations: [
          {
            platform_id: "plat-uuid-1",
            language_code: "fr",
            name: "PS5 Modifié",
            abbreviation: "PS5",
          },
        ],
      };
      let callCount = 0;

      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          callCount++;
          if (callCount === 1) {
            return {
              select: vi.fn(() => ({
                eq: vi.fn(() => ({
                  single: vi.fn(() =>
                    Promise.resolve({ data: { id: "plat-uuid-1" }, error: null })
                  ),
                })),
              })),
            };
          }
          if (callCount === 2) {
            return { update: vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ error: null })) })) };
          }
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: updatedPlatform, error: null })),
              })),
            })),
          };
        }
        if (table === "platform_translations") {
          return { upsert: vi.fn(() => Promise.resolve({ error: null })) };
        }
        if (table === "game_platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => Promise.resolve({ count: 2, error: null })),
            })),
          };
        }
        return {};
      });

      const res = await PUT(
        makeRequest("http://localhost/api/admin/platforms/playstation-5", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            translations: [{ language_code: "fr", name: "PS5 Modifié" }],
          }),
        }),
        makeParams("playstation-5")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.platform.translations[0].name).toBe("PS5 Modifié");
      expect(body.platform.gameCount).toBe(2);
    });

    test("accepts an Iconify icon and removes a translation whose name was cleared", async () => {
      const platformUpdate = vi.fn((_fields: Record<string, unknown>) => ({
        eq: vi.fn(() => Promise.resolve({ error: null })),
      }));
      const upsert = vi.fn((_rows: unknown, _opts: unknown) => Promise.resolve({ error: null }));
      const deleteIn = vi.fn((_col: string, _values: string[]) => Promise.resolve({ error: null }));
      const deleteEq = vi.fn(() => ({ in: deleteIn }));
      let platformCalls = 0;

      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          platformCalls++;
          if (platformCalls === 2) return { update: platformUpdate };
          const data = platformCalls === 1 ? { id: "plat-uuid-1" } : samplePlatform;
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({ single: vi.fn(() => Promise.resolve({ data, error: null })) })),
            })),
          };
        }
        if (table === "platform_translations") {
          return { upsert, delete: vi.fn(() => ({ eq: deleteEq })) };
        }
        return {
          select: vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ count: 0, error: null })) })),
        };
      });

      const res = await PUT(
        makeRequest("http://localhost/api/admin/platforms/playstation-5", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            iconUrl: "simple-icons:playstation",
            translations: [
              { language_code: "fr", name: "", abbreviation: "" },
              { language_code: "en", name: "PlayStation 5", abbreviation: "PS5" },
            ],
          }),
        }),
        makeParams("playstation-5")
      );
      expect(res.status).toBe(200);
      expect(platformUpdate.mock.calls[0][0].icon_url).toBe("simple-icons:playstation");
      expect(upsert.mock.calls[0][0]).toEqual([
        {
          platform_id: "plat-uuid-1",
          language_code: "en",
          name: "PlayStation 5",
          abbreviation: "PS5",
        },
      ]);
      expect(deleteEq).toHaveBeenCalledWith("platform_id", "plat-uuid-1");
      expect(deleteIn).toHaveBeenCalledWith("language_code", ["fr"]);
    });

    test("returns 400 when every translation name is empty", async () => {
      const res = await PUT(
        makeRequest("http://localhost/api/admin/platforms/ps5", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            translations: [
              { language_code: "fr", name: "" },
              { language_code: "en", name: "  " },
            ],
          }),
        }),
        makeParams("ps5")
      );
      expect(res.status).toBe(400);
    });
  });

  // =====================
  // DELETE
  // =====================
  describe("DELETE /api/admin/platforms/[slug]", () => {
    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");
      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/platforms/ps5"),
        makeParams("ps5")
      );
      expect(res.status).toBe(403);
    });

    test("returns 404 when platform not found", async () => {
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() => Promise.resolve({ data: null, error: { code: "PGRST116" } })),
          })),
        })),
      }));

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/platforms/nope"),
        makeParams("nope")
      );
      expect(res.status).toBe(404);
    });

    test("returns 409 when platform is in use without force", async () => {
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({ data: { id: "plat-uuid-1", slug: "ps5" }, error: null })
                ),
              })),
            })),
          };
        }
        if (table === "game_platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => Promise.resolve({ count: 5, error: null })),
            })),
          };
        }
        return {};
      });

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/platforms/ps5"),
        makeParams("ps5")
      );
      expect(res.status).toBe(409);
      const body = await res.json();
      expect(body.type).toBe("IN_USE");
      expect(body.usageCount).toBe(5);
    });

    test("deletes platform with a single DELETE when not in use", async () => {
      const platformDelete = vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ error: null })) }));
      const otherTableDeletes = vi.fn();

      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: { id: "plat-uuid-1" }, error: null })),
              })),
            })),
            delete: platformDelete,
          };
        }
        if (table === "game_platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => Promise.resolve({ count: 0, error: null })),
            })),
            delete: otherTableDeletes,
          };
        }
        return { delete: otherTableDeletes };
      });

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/platforms/ps5"),
        makeParams("ps5")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(platformDelete).toHaveBeenCalledTimes(1);
      expect(otherTableDeletes).not.toHaveBeenCalled();
    });

    test("deletes a used platform with force=true, game links cascading in the database", async () => {
      const platformDelete = vi.fn(() => ({ eq: vi.fn(() => Promise.resolve({ error: null })) }));
      const gamePlatformsDelete = vi.fn();

      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: { id: "plat-uuid-1" }, error: null })),
              })),
            })),
            delete: platformDelete,
          };
        }
        if (table === "game_platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => Promise.resolve({ count: 3, error: null })),
            })),
            delete: gamePlatformsDelete,
          };
        }
        return {};
      });

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/platforms/ps5?force=true"),
        makeParams("ps5")
      );
      expect(res.status).toBe(200);
      expect(platformDelete).toHaveBeenCalledTimes(1);
      expect(gamePlatformsDelete).not.toHaveBeenCalled();
    });

    test("returns 500 when the platform DELETE fails", async () => {
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "platforms") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: { id: "plat-uuid-1" }, error: null })),
              })),
            })),
            delete: vi.fn(() => ({
              eq: vi.fn(() => Promise.resolve({ error: { message: "DB error" } })),
            })),
          };
        }
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => Promise.resolve({ count: 0, error: null })),
          })),
        };
      });

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/platforms/ps5"),
        makeParams("ps5")
      );
      expect(res.status).toBe(500);
      expect((await res.json()).error).toBe("Failed to delete platform");
    });
  });
});
