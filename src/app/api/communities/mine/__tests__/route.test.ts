import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { testUser, useTestRouteEnvironment } from "@/test-helpers/route-environment";

const PLAYER_ID = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";

const { mockFetchMyCommunities } = vi.hoisted(() => ({
  mockFetchMyCommunities: vi.fn(),
}));

vi.mock("@/lib/services/communityServerService", () => ({
  CommunityServerService: { fetchMyCommunities: mockFetchMyCommunities },
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { GET } from "@/app/api/communities/mine/route";

const routeEnv = useTestRouteEnvironment({ signedInAs: testUser("user", { id: PLAYER_ID }) });

describe("/api/communities/mine — GET", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMyCommunities.mockResolvedValue([
      { id: "c1", name: "Alpha Community", slug: "alpha-community" },
    ]);
  });

  it("returns 200 with the current user's communities", async () => {
    const req = new NextRequest("http://localhost/api/communities/mine");
    const res = await GET(req);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.communities).toHaveLength(1);
    expect(mockFetchMyCommunities).toHaveBeenCalledWith(PLAYER_ID);
  });

  it("returns 401 when not authenticated", async () => {
    routeEnv.signOut();
    const req = new NextRequest("http://localhost/api/communities/mine");
    const res = await GET(req);

    expect(res.status).toBe(401);
    expect(mockFetchMyCommunities).not.toHaveBeenCalled();
  });

  it("returns 500 on unexpected error", async () => {
    mockFetchMyCommunities.mockRejectedValue(new Error("DB down"));
    const req = new NextRequest("http://localhost/api/communities/mine");
    const res = await GET(req);

    expect(res.status).toBe(500);
  });
});
