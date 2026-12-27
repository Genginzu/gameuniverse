import { describe, test, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

const loadGameSummaries = vi.fn();
vi.mock("@/lib/supabase-server", () => ({ createRouteHandlerClient: async () => ({}) }));
vi.mock("@/lib/services/admin-games/gameSummaries", () => ({ loadGameSummaries }));

const { GET } = await import("@/app/api/admin/games/summaries/route");

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";

const request = (query: string) =>
  new NextRequest(`http://localhost/api/admin/games/summaries?${query}`);

describe("GET /api/admin/games/summaries", () => {
  beforeEach(() => {
    loadGameSummaries.mockReset();
  });

  test("is reserved to admins", async () => {
    routeEnv.signIn("user");
    expect((await GET(request(`ids=${ID_A}`))).status).toBe(403);
  });

  test("returns the summaries in the order of the ids, unknown ids left out", async () => {
    loadGameSummaries.mockResolvedValue(
      new Map([[ID_A, { id: ID_A, slug: "a", title: "A", coverImage: null }]])
    );

    const res = await GET(request(`ids=${ID_B},${ID_A},${ID_A}&locale=en`));

    expect(res.status).toBe(200);
    expect(loadGameSummaries).toHaveBeenCalledWith({}, [ID_B, ID_A], "en");
    expect(await res.json()).toEqual({
      games: [{ id: ID_A, slug: "a", title: "A", coverImage: null }],
    });
  });

  test("rejects malformed or missing ids", async () => {
    expect((await GET(request("ids=not-a-uuid"))).status).toBe(400);
    expect((await GET(request(""))).status).toBe(400);
    expect(loadGameSummaries).not.toHaveBeenCalled();
  });
});
