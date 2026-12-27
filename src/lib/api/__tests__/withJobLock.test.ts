import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const lock = { release: vi.fn(async () => {}) };
const acquireJobLock = vi.fn();

vi.mock("@/lib/services/jobLockService", () => ({ acquireJobLock }));

const { withJobLock } = await import("@/lib/api/withJobLock");
const { RouteError } = await import("@/lib/api/route");

function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
}

describe("withJobLock", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    acquireJobLock.mockResolvedValue(lock);
  });

  it("refuses with a 409 conflict while another runner holds the lock", async () => {
    acquireJobLock.mockResolvedValue(null);
    const run = vi.fn();

    const error = await withJobLock("global-sync:artworks", run).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(RouteError);
    expect((error as InstanceType<typeof RouteError>).status).toBe(409);
    expect(run).not.toHaveBeenCalled();
  });

  it("releases right after a JSON response", async () => {
    const res = await withJobLock("global-sync:artworks", async () =>
      NextResponse.json({ done: true })
    );

    expect(await res.json()).toEqual({ done: true });
    expect(lock.release).toHaveBeenCalledTimes(1);
  });

  it("releases when the handler throws", async () => {
    const failing = withJobLock("global-sync:artworks", async () => {
      throw new Error("boom");
    });

    await expect(failing).rejects.toThrow("boom");
    expect(lock.release).toHaveBeenCalledTimes(1);
  });

  it("keeps the lock of a streamed response until its body is drained", async () => {
    const res = await withJobLock("bulk-import:games", async () =>
      sseResponse(["data: a\n\n", "data: b\n\n"])
    );

    expect(lock.release).not.toHaveBeenCalled();
    expect(await res.text()).toBe("data: a\n\ndata: b\n\n");
    expect(lock.release).toHaveBeenCalledTimes(1);
  });

  it("releases a streamed response when the client disconnects", async () => {
    const res = await withJobLock("bulk-import:games", async () => sseResponse(["data: a\n\n"]));

    await res.body?.cancel();

    expect(lock.release).toHaveBeenCalledTimes(1);
  });
});
