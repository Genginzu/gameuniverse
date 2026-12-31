/**
 * Tests for admin reviews API routes (GET list + GET/PUT/DELETE by id)
 *
 * Requirements: 1.1, 1.2, 1.3, 1.4, 2.2, 3.2
 */

import { describe, test, expect, beforeEach, vi } from "vitest";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

// --- Mock setup ---
let mockSupabaseFrom: ReturnType<typeof vi.fn>;

const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

const sampleReviewRow = {
  id: "review-1",
  user_id: "user-1",
  game_id: "game-1",
  rating: 15,
  content: "<p>Great game with nice graphics</p>",
  positive_points: ["Good story"],
  negative_points: ["Too short"],
  created_at: "2024-01-15T10:00:00Z",
  updated_at: "2024-01-15T10:00:00Z",
  games: { id: "game-1", game_translations: [{ title: "Zelda" }] },
};

const listRow = {
  game_id: "game-1",
  rating: 15,
  content: "<p>Great game with nice graphics</p>",
  created_at: "2024-01-15T10:00:00Z",
  updated_at: "2024-01-15T10:00:00Z",
  total: 2,
};

const mockRpc = vi.fn();
const mockGetUserById = vi.fn();
vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    from: (table: string) => {
      if (mockSupabaseFrom) return mockSupabaseFrom(table);
      return {};
    },
    auth: { admin: { getUserById: mockGetUserById } },
  }),
}));

// Import after mocks
const { GET: GET_LIST } = await import("@/app/api/admin/reviews/route");
const {
  GET: GET_DETAIL,
  PUT,
  DELETE: DELETE_HANDLER,
} = await import("@/app/api/admin/reviews/[id]/route");

function makeRequest(url: string, init?: RequestInit) {
  return new Request(url, init) as unknown as import("next/server").NextRequest;
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("Admin Reviews API", () => {
  beforeEach(() => {
    mockSupabaseFrom = null as unknown as ReturnType<typeof vi.fn>;
  });

  // =====================
  // GET /api/admin/reviews (list)
  // =====================
  describe("GET /api/admin/reviews", () => {
    test("returns 401 when signed out", async () => {
      routeEnv.signOut();
      const res = await GET_LIST(makeRequest("http://localhost/api/admin/reviews"));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Authentication required", code: "unauthorized" });
    });

    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");
      const res = await GET_LIST(makeRequest("http://localhost/api/admin/reviews"));
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
    });

    test("returns 400 for invalid query parameters", async () => {
      const res = await GET_LIST(makeRequest("http://localhost/api/admin/reviews?limit=101"));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Invalid query parameters");
    });

    test("returns paginated reviews with correct structure", async () => {
      mockRpc.mockResolvedValue({
        data: [
          {
            ...listRow,
            id: "review-1",
            user_id: "user-1",
            username: "player1",
            game_title: "Zelda",
          },
          {
            ...listRow,
            id: "review-2",
            user_id: "user-2",
            rating: 8,
            username: "player2",
            game_title: "Mario",
          },
        ],
        error: null,
      });

      const res = await GET_LIST(
        makeRequest(
          "http://localhost/api/admin/reviews?search=zel&sort_by=game_title&sort_order=asc"
        )
      );
      expect(res.status).toBe(200);
      const body = await res.json();

      expect(mockRpc).toHaveBeenCalledWith("list_admin_reviews", {
        p_term: "zel",
        p_sort_by: "game_title",
        p_ascending: true,
        p_limit: 20,
        p_offset: 0,
      });
      expect(body.reviews).toHaveLength(2);
      expect(body.pagination.totalCount).toBe(2);
      expect(body.pagination.currentPage).toBe(1);
      expect(body.pagination.limit).toBe(20);

      // Verify AdminReview shape (Req 1.2)
      const review = body.reviews[0];
      expect(review.playerName).toBe("player1");
      expect(review).not.toHaveProperty("playerEmail");
      expect(mockGetUserById).not.toHaveBeenCalled();
      expect(review.gameTitle).toBe("Zelda");
      expect(review.rating).toBe(15);
      expect(review.contentExcerpt).toBe("Great game with nice graphics");
      expect(review.createdAt).toBeDefined();
    });

    test("escapes LIKE wildcards in the search term", async () => {
      mockRpc.mockResolvedValue({ data: [], error: null });

      await GET_LIST(makeRequest("http://localhost/api/admin/reviews?search=%20a_b%25c%5C%20"));

      expect(mockRpc).toHaveBeenLastCalledWith(
        "list_admin_reviews",
        expect.objectContaining({ p_term: "a\\_b\\%c\\\\" })
      );
    });

    test("returns empty list when no reviews exist", async () => {
      mockRpc.mockResolvedValue({ data: [], error: null });

      const res = await GET_LIST(makeRequest("http://localhost/api/admin/reviews"));
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.reviews).toHaveLength(0);
      expect(body.pagination.totalCount).toBe(0);
    });

    test("returns 500 when the list RPC fails", async () => {
      mockRpc.mockResolvedValue({ data: null, error: { message: "DB error" } });

      const res = await GET_LIST(makeRequest("http://localhost/api/admin/reviews"));
      expect(res.status).toBe(500);
    });
  });

  // =====================
  // GET /api/admin/reviews/[id]
  // =====================
  describe("GET /api/admin/reviews/[id]", () => {
    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");
      const res = await GET_DETAIL(
        makeRequest("http://localhost/api/admin/reviews/review-1"),
        makeParams("review-1")
      );
      expect(res.status).toBe(403);
    });

    test("returns review detail when found", async () => {
      let callCount = 0;
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({ data: { username: "player1" }, error: null })
                ),
              })),
            })),
          };
        }
        // game_reviews
        callCount++;
        const singleMock = vi.fn(() => Promise.resolve({ data: sampleReviewRow, error: null }));
        const eqMock = vi.fn(() => ({ single: singleMock }));
        const selectMock = vi.fn(() => ({ eq: eqMock }));
        return { select: selectMock };
      });

      const res = await GET_DETAIL(
        makeRequest("http://localhost/api/admin/reviews/review-1"),
        makeParams("review-1")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.id).toBe("review-1");
      expect(body.rating).toBe(15);
      expect(body.content).toBe("<p>Great game with nice graphics</p>");
      expect(body.positivePoints).toEqual(["Good story"]);
      expect(body.negativePoints).toEqual(["Too short"]);
      expect(body.playerName).toBe("player1");
      expect(body.gameTitle).toBe("Zelda");
    });

    test("prefers the French game title, then English", async () => {
      const row = {
        ...sampleReviewRow,
        games: {
          game_translations: [
            { title: "Zelda DE", language_code: "de" },
            { title: "Zelda EN", language_code: "en" },
            { title: "Zelda FR", language_code: "fr" },
          ],
        },
      };
      mockSupabaseFrom = vi.fn((table: string) => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: table === "profiles" ? { username: "player1" } : row,
                error: null,
              })
            ),
          })),
        })),
      }));

      const res = await GET_DETAIL(
        makeRequest("http://localhost/api/admin/reviews/review-1"),
        makeParams("review-1")
      );
      expect((await res.json()).gameTitle).toBe("Zelda FR");
    });

    test("returns 404 when review not found", async () => {
      const singleMock = vi.fn(() =>
        Promise.resolve({ data: null, error: { code: "PGRST116", message: "not found" } })
      );
      const eqMock = vi.fn(() => ({ single: singleMock }));
      const selectMock = vi.fn(() => ({ eq: eqMock }));
      mockSupabaseFrom = vi.fn(() => ({ select: selectMock }));

      const res = await GET_DETAIL(
        makeRequest("http://localhost/api/admin/reviews/nonexistent"),
        makeParams("nonexistent")
      );
      expect(res.status).toBe(404);
    });
  });

  // =====================
  // PUT /api/admin/reviews/[id]
  // =====================
  describe("PUT /api/admin/reviews/[id]", () => {
    const validBody = {
      rating: 18,
      content: "<p>Updated review content</p>",
      positivePoints: ["Amazing"],
      negativePoints: ["Nothing"],
    };

    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");
      const res = await PUT(
        makeRequest("http://localhost/api/admin/reviews/review-1", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validBody),
        }),
        makeParams("review-1")
      );
      expect(res.status).toBe(403);
    });

    test("returns 400 for invalid input", async () => {
      const res = await PUT(
        makeRequest("http://localhost/api/admin/reviews/review-1", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating: 25, content: "" }),
        }),
        makeParams("review-1")
      );
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Invalid request body");
    });

    test("returns 404 when review does not exist", async () => {
      const singleMock = vi.fn(() =>
        Promise.resolve({ data: null, error: { code: "PGRST116", message: "not found" } })
      );
      const eqMock = vi.fn(() => ({ single: singleMock }));
      const selectMock = vi.fn(() => ({ eq: eqMock }));
      mockSupabaseFrom = vi.fn(() => ({ select: selectMock }));

      const res = await PUT(
        makeRequest("http://localhost/api/admin/reviews/nonexistent", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validBody),
        }),
        makeParams("nonexistent")
      );
      expect(res.status).toBe(404);
    });

    test("updates review successfully (Req 2.2)", async () => {
      const updatedRow = {
        ...sampleReviewRow,
        rating: 18,
        content: "<p>Updated review content</p>",
      };
      let callCount = 0;
      const updateMock = vi.fn(() => ({
        eq: vi.fn(() => Promise.resolve({ error: null })),
      }));

      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({ data: { username: "player1" }, error: null })
                ),
              })),
            })),
          };
        }
        // game_reviews
        callCount++;
        if (callCount === 1) {
          // Existence check
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: { id: "review-1" }, error: null })),
              })),
            })),
          };
        }
        if (callCount === 2) {
          return { update: updateMock };
        }
        // Fetch updated
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({ data: updatedRow, error: null })),
            })),
          })),
        };
      });

      const res = await PUT(
        makeRequest("http://localhost/api/admin/reviews/review-1", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validBody),
        }),
        makeParams("review-1")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.rating).toBe(18);
      // A moderation edit must not look like an edit by the author.
      expect(updateMock).toHaveBeenCalledWith(
        expect.not.objectContaining({ updated_at: expect.anything() })
      );
    });
  });

  // =====================
  // DELETE /api/admin/reviews/[id]
  // =====================
  describe("DELETE /api/admin/reviews/[id]", () => {
    test("returns 403 when user is not admin", async () => {
      routeEnv.signIn("user");
      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/reviews/review-1"),
        makeParams("review-1")
      );
      expect(res.status).toBe(403);
    });

    test("returns 404 when review does not exist", async () => {
      const singleMock = vi.fn(() =>
        Promise.resolve({ data: null, error: { code: "PGRST116", message: "not found" } })
      );
      const eqMock = vi.fn(() => ({ single: singleMock }));
      const selectMock = vi.fn(() => ({ eq: eqMock }));
      mockSupabaseFrom = vi.fn(() => ({ select: selectMock }));

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/reviews/nonexistent"),
        makeParams("nonexistent")
      );
      expect(res.status).toBe(404);
    });

    test("deletes review successfully (Req 3.2)", async () => {
      let callCount = 0;
      mockSupabaseFrom = vi.fn(() => {
        callCount++;
        if (callCount === 1) {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: { id: "review-1" }, error: null })),
              })),
            })),
          };
        }
        return {
          delete: vi.fn(() => ({
            eq: vi.fn(() => Promise.resolve({ error: null })),
          })),
        };
      });

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/reviews/review-1"),
        makeParams("review-1")
      );
      expect(res.status).toBe(200);
      expect((await res.json()).success).toBe(true);
    });

    test("returns 500 when delete fails", async () => {
      let callCount = 0;
      mockSupabaseFrom = vi.fn(() => {
        callCount++;
        if (callCount === 1) {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() => Promise.resolve({ data: { id: "review-1" }, error: null })),
              })),
            })),
          };
        }
        return {
          delete: vi.fn(() => ({
            eq: vi.fn(() => Promise.resolve({ error: { message: "DB error" } })),
          })),
        };
      });

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/reviews/review-1"),
        makeParams("review-1")
      );
      expect(res.status).toBe(500);
    });
  });
});
