import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { testUser, useTestRouteEnvironment } from "@/test-helpers/route-environment";

const USER_ID = "aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";

const routeEnv = useTestRouteEnvironment({ signedInAs: testUser("user", { id: USER_ID }) });

/**
 * Creates a chainable mock that mimics the Supabase query builder.
 * The chain object carries the result properties (count, error) so that
 * the awaited value resolves to { count, error } regardless of chain length.
 */
let mockQueryResult: { count: number | null; error: unknown };

const createMockChain = () => {
  const chain: Record<string, unknown> = {};
  chain.select = vi.fn(() => ({ ...chain, ...mockQueryResult, eq: chain.eq }));
  chain.eq = vi.fn(() => ({ ...chain, ...mockQueryResult }));
  return chain;
};

const mockChain = createMockChain();
const mockFrom = vi.fn(() => mockChain);

vi.mock("@/lib/supabase-server", () => ({
  createRouteHandlerClient: vi.fn(() => Promise.resolve({ from: mockFrom })),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import { GET } from "@/app/api/players/me/friends/pending-count/route";

const request = () => new NextRequest("http://localhost/api/players/me/friends/pending-count");

describe("/api/players/me/friends/pending-count — GET", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockQueryResult = { count: 3, error: null };
  });

  it("returns 200 with pending count", async () => {
    mockQueryResult = { count: 5, error: null };

    const res = await GET(request());
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toEqual({ count: 5 });
    expect(mockFrom).toHaveBeenCalledWith("friendships");
    expect(mockChain.eq).toHaveBeenCalledWith("receiver_id", USER_ID);
  });

  it("returns 401 when not authenticated", async () => {
    routeEnv.signOut();

    const res = await GET(request());
    expect(res.status).toBe(401);

    const body = await res.json();
    expect(body).toEqual({ error: "Authentication required", code: "unauthorized" });
  });

  it("returns 500 when Supabase query errors", async () => {
    mockQueryResult = { count: null, error: { message: "DB failure" } };

    const res = await GET(request());
    expect(res.status).toBe(500);

    const body = await res.json();
    expect(body).toEqual({ error: "Internal server error" });
  });

  it("returns count 0 when count is null", async () => {
    mockQueryResult = { count: null, error: null };

    const res = await GET(request());
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toEqual({ count: 0 });
  });
});
