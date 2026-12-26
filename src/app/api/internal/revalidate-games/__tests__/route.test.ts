import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock("@/lib/isr/revalidateGamePages", () => ({ revalidateGamePages: vi.fn() }));

import { POST } from "@/app/api/internal/revalidate-games/route";
import { revalidateGamePages } from "@/lib/isr/revalidateGamePages";

function request(body: unknown, secret?: string) {
  return new NextRequest("http://localhost/api/internal/revalidate-games", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(secret ? { "x-edge-callback-secret": secret } : {}),
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.EDGE_CALLBACK_SECRET = "edge-secret";
});

afterEach(() => {
  delete process.env.EDGE_CALLBACK_SECRET;
});

describe("POST /api/internal/revalidate-games", () => {
  it("returns 401 without a valid callback secret", async () => {
    expect((await POST(request({ slugs: ["zelda"] }))).status).toBe(401);
    expect((await POST(request({ slugs: ["zelda"] }, "wrong"))).status).toBe(401);
    expect(revalidateGamePages).not.toHaveBeenCalled();
  });

  it.each([[{}], [{ slugs: [] }], [{ slugs: ["../admin"] }], [{ slugs: ["a b"] }]])(
    "returns 400 for an invalid body %j",
    async (body) => {
      expect((await POST(request(body, "edge-secret"))).status).toBe(400);
      expect(revalidateGamePages).not.toHaveBeenCalled();
    }
  );

  it("revalidates the given game pages", async () => {
    const res = await POST(request({ slugs: ["zelda", "elden-ring"] }, "edge-secret"));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, revalidated: 2 });
    expect(revalidateGamePages).toHaveBeenCalledWith(["zelda", "elden-ring"]);
  });
});
