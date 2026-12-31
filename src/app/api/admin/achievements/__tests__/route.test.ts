/**
 * Unit tests for GET/POST /api/admin/achievements
 * Tests auth protection, validation, duplicate key, pagination, and creation.
 */

import { describe, test, expect, beforeEach, vi } from "vitest";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

// --- Mutable mock references ---
let mockSupabaseFrom: ReturnType<typeof vi.fn> | null;

const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    from: (table: string) => (mockSupabaseFrom ? mockSupabaseFrom(table) : {}),
  }),
}));

vi.mock("@/lib/logger", () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// Import after mocks
const { GET, POST } = await import("@/app/api/admin/achievements/route");

const BASE_URL = "http://localhost/api/admin/achievements";

function makeRequest(url: string, init?: RequestInit) {
  return new Request(url, init) as unknown as import("next/server").NextRequest;
}

const VALID_ACHIEVEMENT = {
  key: "first_game",
  category: "library",
  tier: "bronze",
  threshold: 1,
  xpValue: 50,
  icon: "trophy",
  nameFr: "Premier jeu",
  nameEn: "First game",
  descriptionFr: "Ajoutez votre premier jeu",
  descriptionEn: "Add your first game",
  sortOrder: 1,
};

const MOCK_ROW = {
  id: "aaaa-bbbb-cccc-dddd",
  key: "first_game",
  category: "library",
  tier: "bronze",
  threshold: 1,
  xp_value: 50,
  icon: "trophy",
  name_fr: "Premier jeu",
  name_en: "First game",
  description_fr: "Ajoutez votre premier jeu",
  description_en: "Add your first game",
  sort_order: 1,
};

describe("Admin Achievements API — GET/POST", () => {
  beforeEach(() => {
    mockSupabaseFrom = null;
  });

  // --- GET ---

  describe("GET /api/admin/achievements", () => {
    test("returns 401 when signed out", async () => {
      routeEnv.signOut();

      const res = await GET(makeRequest(BASE_URL));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: "Authentication required", code: "unauthorized" });
    });

    test("returns 403 when not admin", async () => {
      routeEnv.signIn("user");

      const res = await GET(makeRequest(BASE_URL));
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
    });

    test("returns 400 for invalid query parameters", async () => {
      const res = await GET(makeRequest(`${BASE_URL}?limit=101`));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Invalid query parameters");
    });

    test("returns paginated achievements", async () => {
      const selectMock = vi.fn(() => Promise.resolve({ data: [MOCK_ROW], error: null }));
      mockSupabaseFrom = vi.fn(() => ({ select: selectMock }));

      const res = await GET(makeRequest(BASE_URL));
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.achievements).toHaveLength(1);
      expect(body.achievements[0].key).toBe("first_game");
      expect(body.achievements[0].xpValue).toBe(50);
      expect(body.pagination).toMatchObject({
        currentPage: 1,
        totalCount: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    test("pages a stable tier order: bronze, silver, gold, ties by catalog order", async () => {
      const rows = [
        { ...MOCK_ROW, id: "1", key: "a_gold", tier: "gold", sort_order: 1 },
        { ...MOCK_ROW, id: "2", key: "b_silver", tier: "silver", sort_order: 1 },
        { ...MOCK_ROW, id: "3", key: "c_bronze", tier: "bronze", sort_order: 2 },
        { ...MOCK_ROW, id: "4", key: "d_bronze", tier: "bronze", sort_order: 1 },
      ];
      mockSupabaseFrom = vi.fn(() => ({
        select: vi.fn(() => Promise.resolve({ data: rows, error: null })),
      }));

      const page = async (n: number) => {
        const res = await GET(makeRequest(`${BASE_URL}?sort_by=tier&limit=2&page=${n}`));
        return (await res.json()) as { achievements: { key: string }[]; pagination: object };
      };
      const first = await page(1);
      const second = await page(2);

      expect(first.achievements.map((a) => a.key)).toEqual(["d_bronze", "c_bronze"]);
      expect(second.achievements.map((a) => a.key)).toEqual(["b_silver", "a_gold"]);
      expect(first.pagination).toMatchObject({ totalCount: 4, totalPages: 2, hasNextPage: true });
    });

    test("searches the name column of the requested locale", async () => {
      const orMock = vi.fn(() => Promise.resolve({ data: [MOCK_ROW], error: null }));
      mockSupabaseFrom = vi.fn(() => ({ select: vi.fn(() => ({ or: orMock })) }));

      const res = await GET(makeRequest(`${BASE_URL}?search=first&locale=en`));
      expect(res.status).toBe(200);
      expect(orMock).toHaveBeenCalledWith(expect.stringContaining("name_en.ilike"));
      expect(orMock).toHaveBeenCalledWith(expect.not.stringContaining("name_fr"));
    });
  });

  // --- POST ---

  describe("POST /api/admin/achievements", () => {
    test("returns 403 when not admin", async () => {
      routeEnv.signIn("user");

      const res = await POST(
        makeRequest(BASE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(VALID_ACHIEVEMENT),
        })
      );
      expect(res.status).toBe(403);
      expect((await res.json()).error).toBe("Admin access required");
    });

    test("returns 400 for invalid data (missing key)", async () => {
      const res = await POST(
        makeRequest(BASE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...VALID_ACHIEVEMENT, key: "" }),
        })
      );
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBe("Invalid request body");
      expect(body.code).toBe("validation");
      expect(body.details).toBeDefined();
    });

    test("returns 400 for negative threshold", async () => {
      const res = await POST(
        makeRequest(BASE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...VALID_ACHIEVEMENT, threshold: -1 }),
        })
      );
      expect(res.status).toBe(400);
    });

    test("returns 400 for a key longer than the 50-character column", async () => {
      const res = await POST(
        makeRequest(BASE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...VALID_ACHIEVEMENT, key: `a${"b".repeat(50)}` }),
        })
      );
      expect(res.status).toBe(400);
    });

    test("returns 409 for duplicate key", async () => {
      // maybeSingle returns existing row → duplicate
      const maybeSingleMock = vi.fn(() =>
        Promise.resolve({ data: { id: "existing-id" }, error: null })
      );
      const selectMock = vi.fn(() => ({
        eq: vi.fn(() => ({ maybeSingle: maybeSingleMock })),
      }));
      mockSupabaseFrom = vi.fn(() => ({ select: selectMock }));

      const res = await POST(
        makeRequest(BASE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(VALID_ACHIEVEMENT),
        })
      );
      expect(res.status).toBe(409);
      expect((await res.json()).error).toBe("Achievement key already exists");
    });

    test("returns 201 for valid creation", async () => {
      // First call: uniqueness check (select → eq → maybeSingle → null)
      // Second call: insert chain
      let callCount = 0;
      mockSupabaseFrom = vi.fn(() => {
        callCount++;
        if (callCount === 1) {
          // Uniqueness check
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(() => Promise.resolve({ data: null, error: null })),
              })),
            })),
          };
        }
        // Insert chain
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn(() => Promise.resolve({ data: MOCK_ROW, error: null })),
            })),
          })),
        };
      });

      const res = await POST(
        makeRequest(BASE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(VALID_ACHIEVEMENT),
        })
      );
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.achievement.key).toBe("first_game");
      expect(body.achievement.xpValue).toBe(50);
    });
  });
});
