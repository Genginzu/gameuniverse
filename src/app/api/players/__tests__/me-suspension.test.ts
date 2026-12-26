import { describe, test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { testUser, useTestRouteEnvironment } from "@/test-helpers/route-environment";

const routeEnv = useTestRouteEnvironment({ signedInAs: testUser("user", { id: "u1" }) });

const mockGetActiveSuspension = vi.fn();
vi.mock("@/lib/services/suspensionGuard", () => ({
  getActiveSuspension: (...args: unknown[]) => mockGetActiveSuspension(...args),
}));

import { GET } from "@/app/api/players/me/suspension/route";

const request = () => new NextRequest("http://localhost/api/players/me/suspension");

beforeEach(() => vi.clearAllMocks());

describe("GET /api/players/me/suspension", () => {
  test("401 for guests", async () => {
    routeEnv.signOut();
    const res = await GET(request());
    expect(res.status).toBe(401);
    expect(mockGetActiveSuspension).not.toHaveBeenCalled();
  });

  test("not suspended", async () => {
    mockGetActiveSuspension.mockResolvedValue(null);
    const res = await GET(request());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ suspended: false, until: null });
  });

  test("suspended with an end date, never cached", async () => {
    mockGetActiveSuspension.mockResolvedValue({ until: "2026-10-25T11:49:00.000Z" });
    const res = await GET(request());
    expect(await res.json()).toEqual({ suspended: true, until: "2026-10-25T11:49:00.000Z" });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mockGetActiveSuspension).toHaveBeenCalledWith("u1");
  });
});
