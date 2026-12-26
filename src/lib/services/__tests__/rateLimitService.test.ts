import { describe, it, expect, vi, beforeEach } from "vitest";

const mockRpc = vi.fn();
vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: () => ({ rpc: mockRpc }) }));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));

import {
  clientIp,
  consumeRateLimit,
  rateLimitKey,
  RATE_LIMITS,
} from "@/lib/services/rateLimitService";

const req = (headers: Record<string, string>) => new Request("http://localhost/api/x", { headers });

describe("rateLimitService", () => {
  beforeEach(() => {
    mockRpc.mockReset();
  });

  it("keys signed-in callers by user id and anonymous callers by first forwarded IP", () => {
    expect(rateLimitKey("review", { userId: "u1" })).toBe("review:user:u1");
    expect(
      rateLimitKey("search", { request: req({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }) })
    ).toBe("search:ip:203.0.113.7");
    expect(clientIp(req({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
  });

  it("passes the action limits to consume_rate_limit and lets allowed calls through", async () => {
    mockRpc.mockResolvedValue({ data: { allowed: true, retry_after: 0 }, error: null });
    expect(await consumeRateLimit("review", { userId: "u1" })).toEqual({ allowed: true });
    expect(mockRpc).toHaveBeenCalledWith("consume_rate_limit", {
      p_key: "review:user:u1",
      p_limit: RATE_LIMITS.review.limit,
      p_window_seconds: RATE_LIMITS.review.windowSeconds,
    });
  });

  it("refuses with the retry delay when over the limit", async () => {
    mockRpc.mockResolvedValue({ data: { allowed: false, retry_after: 42 }, error: null });
    expect(await consumeRateLimit("comment", { userId: "u1" })).toEqual({
      allowed: false,
      retryAfter: 42,
    });
  });

  it("fails open when the database errors", async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect(await consumeRateLimit("upload", { userId: "u1" })).toEqual({ allowed: true });
  });
});
