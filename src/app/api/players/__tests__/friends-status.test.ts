import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { testUser, useTestRouteEnvironment } from "@/test-helpers/route-environment";

const PLAYER_ID = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
const USER_ID = "bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb";

const routeEnv = useTestRouteEnvironment({ signedInAs: testUser("user", { id: USER_ID }) });

const { mockGetRelationshipStatus } = vi.hoisted(() => ({
  mockGetRelationshipStatus: vi.fn(),
}));

vi.mock("@/lib/services/friendServerService", () => ({
  FriendServerService: {
    getRelationshipStatus: mockGetRelationshipStatus,
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { GET } from "@/app/api/players/[id]/friends/status/route";

function makeParams(id = PLAYER_ID): { params: Promise<{ id: string }> } {
  return { params: Promise.resolve({ id }) };
}

describe("/api/players/[id]/friends/status — GET", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetRelationshipStatus.mockResolvedValue({ status: "none" });
  });

  it("returns 200 with relationship status", async () => {
    mockGetRelationshipStatus.mockResolvedValue({ status: "accepted", friendshipId: "f1" });
    const req = new NextRequest(`http://localhost/api/players/${PLAYER_ID}/friends/status`);
    const res = await GET(req, makeParams());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("accepted");
    expect(body.friendshipId).toBe("f1");
  });

  it("returns 401 when not authenticated", async () => {
    routeEnv.signOut();
    const req = new NextRequest(`http://localhost/api/players/${PLAYER_ID}/friends/status`);
    const res = await GET(req, makeParams());
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe("unauthorized");
  });

  it("calls getRelationshipStatus with correct user and target", async () => {
    const req = new NextRequest(`http://localhost/api/players/${PLAYER_ID}/friends/status`);
    await GET(req, makeParams());
    expect(mockGetRelationshipStatus).toHaveBeenCalledWith(USER_ID, PLAYER_ID);
  });

  it("returns 500 on unexpected error", async () => {
    mockGetRelationshipStatus.mockRejectedValue(new Error("DB error"));
    const req = new NextRequest(`http://localhost/api/players/${PLAYER_ID}/friends/status`);
    const res = await GET(req, makeParams());
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("Internal server error");
  });
});
