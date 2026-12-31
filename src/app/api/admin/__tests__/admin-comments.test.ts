/**
 * Tests for admin comments API routes (GET list + GET/PUT/DELETE by id)
 *
 * Requirements: 4.1, 5.2, 6.2, 7.1, 7.2
 */

import { describe, test, expect, beforeEach, vi } from "vitest";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

// --- Mock state ---
let mockSupabaseFrom: ReturnType<typeof vi.fn>;

const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

const sampleCommentRow = {
  id: "comment-1",
  user_id: "user-1",
  character_id: "char-1",
  content: "Great character with amazing abilities",
  created_at: "2024-02-15T10:00:00Z",
  updated_at: "2024-02-15T10:00:00Z",
  characters: {
    id: "char-1",
    character_translations: [
      { name: "Link (EN)", language_code: "en" },
      { name: "Link (FR)", language_code: "fr" },
    ],
  },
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

const mockRpc = vi.fn();
const mockGetUserById = vi.fn();
vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    auth: { admin: { getUserById: mockGetUserById } },
  }),
}));

// Import after mocks
const { GET: GET_LIST } = await import("@/app/api/admin/comments/route");
const {
  GET: GET_DETAIL,
  PUT,
  DELETE: DELETE_HANDLER,
} = await import("@/app/api/admin/comments/[id]/route");

function makeRequest(url: string, init?: RequestInit) {
  return new Request(url, init) as unknown as import("next/server").NextRequest;
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("Admin Comments API", () => {
  beforeEach(() => {
    mockSupabaseFrom = null as unknown as ReturnType<typeof vi.fn>;
  });

  // =====================
  // GET /api/admin/comments (list)
  // =====================
  describe("GET /api/admin/comments", () => {
    test("returns 401 when signed out", async () => {
      routeEnv.signOut();
      const res = await GET_LIST(makeRequest("http://localhost/api/admin/comments"));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Authentication required", code: "unauthorized" });
    });

    test("returns 403 when user is not admin (Req 7.1, 7.2)", async () => {
      routeEnv.signIn("user");
      const res = await GET_LIST(makeRequest("http://localhost/api/admin/comments"));
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
    });

    test("returns 400 for invalid query parameters", async () => {
      const res = await GET_LIST(makeRequest("http://localhost/api/admin/comments?limit=0"));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Invalid query parameters");
    });

    test("returns paginated comments with correct structure (Req 4.1)", async () => {
      mockRpc.mockResolvedValue({
        data: [
          {
            id: "comment-1",
            user_id: "user-1",
            character_id: "char-1",
            content: "Great character with amazing abilities",
            created_at: "2024-02-15T10:00:00Z",
            updated_at: "2024-02-15T10:00:00Z",
            username: "player1",
            character_name: "Link",
            total: 1,
          },
        ],
        error: null,
      });

      const res = await GET_LIST(
        makeRequest("http://localhost/api/admin/comments?search=%20lin%20&page=2")
      );
      expect(res.status).toBe(200);
      const body = await res.json();

      expect(mockRpc).toHaveBeenCalledWith("list_admin_comments", {
        p_term: "lin",
        p_sort_by: "created_at",
        p_ascending: false,
        p_limit: 20,
        p_offset: 20,
      });
      expect(body.comments).toHaveLength(1);
      expect(body.pagination.totalCount).toBe(1);
      expect(body.pagination.currentPage).toBe(2);
      expect(body.pagination.limit).toBe(20);

      const comment = body.comments[0];
      expect(comment.playerName).toBe("player1");
      expect(comment).not.toHaveProperty("playerEmail");
      expect(mockGetUserById).not.toHaveBeenCalled();
      expect(comment.characterName).toBe("Link");
      expect(comment.contentExcerpt).toBeDefined();
      expect(comment.createdAt).toBeDefined();
    });

    test("escapes LIKE wildcards in the search term", async () => {
      mockRpc.mockResolvedValue({ data: [], error: null });
      await GET_LIST(makeRequest("http://localhost/api/admin/comments?search=50%25_off"));
      expect(mockRpc).toHaveBeenCalledWith(
        "list_admin_comments",
        expect.objectContaining({ p_term: "50\\%\\_off" })
      );
    });

    test("returns 500 when the search RPC fails", async () => {
      mockRpc.mockResolvedValue({ data: null, error: { message: "DB error" } });
      const res = await GET_LIST(makeRequest("http://localhost/api/admin/comments"));
      expect(res.status).toBe(500);
    });
  });

  // =====================
  // GET /api/admin/comments/[id]
  // =====================
  describe("GET /api/admin/comments/[id]", () => {
    test("returns 403 when user is not admin (Req 7.1, 7.2)", async () => {
      routeEnv.signIn("user");
      const res = await GET_DETAIL(
        makeRequest("http://localhost/api/admin/comments/comment-1"),
        makeParams("comment-1")
      );
      expect(res.status).toBe(403);
    });

    test("returns 404 when comment not found", async () => {
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: null,
                error: { code: "PGRST116", message: "not found" },
              })
            ),
          })),
        })),
      }));

      const res = await GET_DETAIL(
        makeRequest("http://localhost/api/admin/comments/nonexistent"),
        makeParams("nonexistent")
      );
      expect(res.status).toBe(404);
    });

    test("returns comment detail when found", async () => {
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({
                    data: { username: "player1" },
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        // character_comments
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({ data: sampleCommentRow, error: null })),
            })),
          })),
        };
      });

      const res = await GET_DETAIL(
        makeRequest("http://localhost/api/admin/comments/comment-1"),
        makeParams("comment-1")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.id).toBe("comment-1");
      expect(body.content).toBe("Great character with amazing abilities");
      expect(body.playerName).toBe("player1");
      expect(body.characterName).toBe("Link (FR)");
    });

    test("skips the profile lookup for an anonymised comment", async () => {
      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "profiles") throw new Error("profiles must not be queried");
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() =>
                Promise.resolve({ data: { ...sampleCommentRow, user_id: null }, error: null })
              ),
            })),
          })),
        };
      });

      const res = await GET_DETAIL(
        makeRequest("http://localhost/api/admin/comments/comment-1"),
        makeParams("comment-1")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.userId).toBeNull();
      expect(body.playerName).toBeNull();
    });
  });

  // =====================
  // PUT /api/admin/comments/[id]
  // =====================
  describe("PUT /api/admin/comments/[id]", () => {
    const validBody = { content: "Updated comment content" };

    test("returns 403 when user is not admin (Req 7.1, 7.2)", async () => {
      routeEnv.signIn("user");
      const res = await PUT(
        makeRequest("http://localhost/api/admin/comments/comment-1", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validBody),
        }),
        makeParams("comment-1")
      );
      expect(res.status).toBe(403);
    });

    test("returns 400 for invalid input — empty content (Req 5.2)", async () => {
      const res = await PUT(
        makeRequest("http://localhost/api/admin/comments/comment-1", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: "   " }),
        }),
        makeParams("comment-1")
      );
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Invalid request body");
    });

    test("returns 404 when comment does not exist", async () => {
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: null,
                error: { code: "PGRST116", message: "not found" },
              })
            ),
          })),
        })),
      }));

      const res = await PUT(
        makeRequest("http://localhost/api/admin/comments/nonexistent", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validBody),
        }),
        makeParams("nonexistent")
      );
      expect(res.status).toBe(404);
    });

    test("updates comment successfully (Req 5.2)", async () => {
      const updatedRow = {
        ...sampleCommentRow,
        content: "Updated comment content",
        updated_at: "2024-02-15T14:00:00Z",
      };
      let callCount = 0;

      mockSupabaseFrom = vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({
                    data: { username: "player1" },
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        // character_comments
        callCount++;
        if (callCount === 1) {
          // Existence check
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({
                    data: { id: "comment-1" },
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        if (callCount === 2) {
          // Update
          return {
            update: vi.fn(() => ({
              eq: vi.fn(() => Promise.resolve({ error: null })),
            })),
          };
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
        makeRequest("http://localhost/api/admin/comments/comment-1", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(validBody),
        }),
        makeParams("comment-1")
      );
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.content).toBe("Updated comment content");
      expect(body.playerName).toBe("player1");
    });
  });

  // =====================
  // DELETE /api/admin/comments/[id]
  // =====================
  describe("DELETE /api/admin/comments/[id]", () => {
    test("returns 403 when user is not admin (Req 7.1, 7.2)", async () => {
      routeEnv.signIn("user");
      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/comments/comment-1"),
        makeParams("comment-1")
      );
      expect(res.status).toBe(403);
    });

    test("returns 404 when comment does not exist", async () => {
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() =>
              Promise.resolve({
                data: null,
                error: { code: "PGRST116", message: "not found" },
              })
            ),
          })),
        })),
      }));

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/comments/nonexistent"),
        makeParams("nonexistent")
      );
      expect(res.status).toBe(404);
    });

    test("deletes comment successfully (Req 6.2)", async () => {
      let callCount = 0;
      mockSupabaseFrom = vi.fn(() => {
        callCount++;
        if (callCount === 1) {
          // Existence check
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(() =>
                  Promise.resolve({
                    data: { id: "comment-1" },
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        // Delete
        return {
          delete: vi.fn(() => ({
            eq: vi.fn(() => Promise.resolve({ error: null })),
          })),
        };
      });

      const res = await DELETE_HANDLER(
        makeRequest("http://localhost/api/admin/comments/comment-1"),
        makeParams("comment-1")
      );
      expect(res.status).toBe(200);
      expect((await res.json()).success).toBe(true);
    });
  });
});
