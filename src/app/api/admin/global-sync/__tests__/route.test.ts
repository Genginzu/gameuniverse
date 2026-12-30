/**
 * Route tests for /api/admin/global-sync/**: admin gate, query and body parsing,
 * and the HTTP mapping of the global sync service results.
 */
import { describe, test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

const mocks = vi.hoisted(() => ({
  adminClient: { tag: "service-role" },
  listGlobalSyncEntries: vi.fn(),
  downloadGlobalSyncBatch: vi.fn(),
  runGlobalSyncBatch: vi.fn(),
  syncArtworksBatch: vi.fn(),
  syncScreenshotsBatch: vi.fn(),
  syncVersionsBatch: vi.fn(),
  syncVideosBatch: vi.fn(),
  syncClassificationsBatch: vi.fn(),
  syncColorsBatch: vi.fn(),
  syncEnrichBatch: vi.fn(),
  syncLanguagesBatch: vi.fn(),
  syncMetascoreBatch: vi.fn(),
  syncPlaytimeBatch: vi.fn(),
  syncPopularityBatch: vi.fn(),
}));

const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: () => mocks.adminClient }));
vi.mock("@/lib/services/global-sync/listEntries", () => ({
  listGlobalSyncEntries: mocks.listGlobalSyncEntries,
}));
vi.mock("@/lib/services/global-sync/downloadBatch", () => ({
  downloadGlobalSyncBatch: mocks.downloadGlobalSyncBatch,
}));
vi.mock("@/lib/services/global-sync/syncBatch", () => ({
  runGlobalSyncBatch: mocks.runGlobalSyncBatch,
}));
vi.mock("@/lib/services/global-sync/mediaPhases", () => ({
  syncArtworksBatch: mocks.syncArtworksBatch,
  syncScreenshotsBatch: mocks.syncScreenshotsBatch,
  syncVersionsBatch: mocks.syncVersionsBatch,
  syncVideosBatch: mocks.syncVideosBatch,
}));
vi.mock("@/lib/services/global-sync/classificationsPhase", () => ({
  syncClassificationsBatch: mocks.syncClassificationsBatch,
}));
vi.mock("@/lib/services/global-sync/colorsPhase", () => ({
  syncColorsBatch: mocks.syncColorsBatch,
}));
vi.mock("@/lib/services/global-sync/enrichPhase", () => ({
  syncEnrichBatch: mocks.syncEnrichBatch,
}));
vi.mock("@/lib/services/global-sync/languagesPhase", () => ({
  syncLanguagesBatch: mocks.syncLanguagesBatch,
}));
vi.mock("@/lib/services/global-sync/metascorePhase", () => ({
  syncMetascoreBatch: mocks.syncMetascoreBatch,
}));
vi.mock("@/lib/services/global-sync/scorePhases", () => ({
  syncPlaytimeBatch: mocks.syncPlaytimeBatch,
  syncPopularityBatch: mocks.syncPopularityBatch,
}));

const { GET: listEntries } = await import("@/app/api/admin/global-sync/route");
const { POST: download } = await import("@/app/api/admin/global-sync/download/route");
const { POST: sync } = await import("@/app/api/admin/global-sync/sync/route");

const PHASE_ROUTES = [
  ["artworks", mocks.syncArtworksBatch],
  ["classifications", mocks.syncClassificationsBatch],
  ["colors", mocks.syncColorsBatch],
  ["enrich", mocks.syncEnrichBatch],
  ["languages", mocks.syncLanguagesBatch],
  ["metascore", mocks.syncMetascoreBatch],
  ["playtime", mocks.syncPlaytimeBatch],
  ["popularity", mocks.syncPopularityBatch],
  ["screenshots", mocks.syncScreenshotsBatch],
  ["versions", mocks.syncVersionsBatch],
  ["videos", mocks.syncVideosBatch],
] as const;

const phaseHandlers = await Promise.all(
  PHASE_ROUTES.map(async ([phase, service]) => {
    const route = await import(`@/app/api/admin/global-sync/${phase}/route`);
    return { phase, service, POST: route.POST as (req: NextRequest) => Promise<Response> };
  })
);

const BASE_URL = "http://localhost/api/admin/global-sync";

function postRequest(path: string, body?: unknown) {
  return new NextRequest(`${BASE_URL}${path}`, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

describe("GET /api/admin/global-sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 401 when signed out", async () => {
    routeEnv.signOut();
    const res = await listEntries(new NextRequest(BASE_URL));
    expect(res.status).toBe(401);
    expect(mocks.listGlobalSyncEntries).not.toHaveBeenCalled();
  });

  test("returns 403 for a non-admin", async () => {
    routeEnv.signIn("user");
    const res = await listEntries(new NextRequest(BASE_URL));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
  });

  test("passes the parsed query to the service with the service-role client", async () => {
    const entries = { entries: [{ id: 1 }], total: 1, page: 2, totalPages: 1 };
    mocks.listGlobalSyncEntries.mockResolvedValue(entries);

    const res = await listEntries(
      new NextRequest(`${BASE_URL}?page=2&limit=5000&search=%20zelda%20&filter=matched`)
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(entries);
    expect(mocks.listGlobalSyncEntries).toHaveBeenCalledWith(mocks.adminClient, {
      page: 2,
      limit: 200,
      search: "zelda",
      filter: "matched",
    });
  });

  test("defaults to page 1 and the 'all' filter", async () => {
    mocks.listGlobalSyncEntries.mockResolvedValue({
      entries: [],
      total: 0,
      page: 1,
      totalPages: 0,
    });

    await listEntries(new NextRequest(`${BASE_URL}?page=-3`));

    expect(mocks.listGlobalSyncEntries).toHaveBeenCalledWith(mocks.adminClient, {
      page: 1,
      limit: 100,
      search: "",
      filter: "all",
    });
  });

  test("returns 500 when the service fails", async () => {
    mocks.listGlobalSyncEntries.mockResolvedValue(null);
    const res = await listEntries(new NextRequest(BASE_URL));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to fetch entries" });
  });
});

describe("POST /api/admin/global-sync/download", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 403 for a non-admin and downloads nothing", async () => {
    routeEnv.signIn("user");
    const res = await download(postRequest("/download", { afterId: 10 }));
    expect(res.status).toBe(403);
    expect(mocks.downloadGlobalSyncBatch).not.toHaveBeenCalled();
  });

  test("downloads the batch after the given cursor", async () => {
    mocks.downloadGlobalSyncBatch.mockResolvedValue({
      status: "ok",
      inserted: 500,
      hasMore: true,
      lastId: 1500,
    });

    const res = await download(postRequest("/download", { afterId: "1000" }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inserted: 500, hasMore: true, lastId: 1500 });
    expect(mocks.downloadGlobalSyncBatch).toHaveBeenCalledWith(mocks.adminClient, 1000, null);
  });

  test("starts from 0 when the cursor is null", async () => {
    mocks.downloadGlobalSyncBatch.mockResolvedValue({
      status: "ok",
      inserted: 0,
      hasMore: false,
      lastId: 0,
    });

    const res = await download(postRequest("/download", { afterId: null }));

    expect(res.status).toBe(200);
    expect(mocks.downloadGlobalSyncBatch).toHaveBeenCalledWith(mocks.adminClient, 0, null);
  });

  test("limits the batch to the requested release year", async () => {
    mocks.downloadGlobalSyncBatch.mockResolvedValue({
      status: "ok",
      inserted: 12,
      hasMore: false,
      lastId: 900,
    });

    const res = await download(postRequest("/download", { afterId: 0, year: 2024 }));

    expect(res.status).toBe(200);
    expect(mocks.downloadGlobalSyncBatch).toHaveBeenCalledWith(mocks.adminClient, 0, 2024);
  });

  test("rejects an out-of-range year", async () => {
    const res = await download(postRequest("/download", { afterId: 0, year: 1800 }));

    expect(res.status).toBe(400);
    expect(mocks.downloadGlobalSyncBatch).not.toHaveBeenCalled();
  });

  test("returns 500 when the batch insert fails", async () => {
    mocks.downloadGlobalSyncBatch.mockResolvedValue({ status: "failed" });
    const res = await download(postRequest("/download", { afterId: 0 }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to insert batch" });
  });
});

describe("POST /api/admin/global-sync/sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 401 when signed out", async () => {
    routeEnv.signOut();
    expect((await sync(postRequest("/sync"))).status).toBe(401);
    expect(mocks.runGlobalSyncBatch).not.toHaveBeenCalled();
  });

  test("returns the batch results", async () => {
    mocks.runGlobalSyncBatch.mockResolvedValue({
      status: "ok",
      results: [{ igdbId: 1 }],
      done: false,
      remaining: 42,
    });

    const res = await sync(postRequest("/sync"));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ results: [{ igdbId: 1 }], done: false, remaining: 42 });
  });

  test("returns 500 when the unsynced entries cannot be fetched", async () => {
    mocks.runGlobalSyncBatch.mockResolvedValue({ status: "fetch_failed" });
    const res = await sync(postRequest("/sync"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to fetch" });
  });

  test("passes the games that already failed this run to the batch", async () => {
    mocks.runGlobalSyncBatch.mockResolvedValue({
      status: "ok",
      results: [],
      done: true,
      remaining: 0,
    });
    await sync(postRequest("/sync", { skipIgdbIds: [422286] }));
    expect(mocks.runGlobalSyncBatch).toHaveBeenCalledWith([422286]);
  });

  test("rejects an invalid skip list", async () => {
    const res = await sync(postRequest("/sync", { skipIgdbIds: ["x"] }));
    expect(res.status).toBe(400);
    expect(mocks.runGlobalSyncBatch).not.toHaveBeenCalled();
  });
});

describe.each(phaseHandlers)("POST /api/admin/global-sync/$phase", ({ phase, service, POST }) => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 403 for a non-admin and runs no phase", async () => {
    routeEnv.signIn("user");
    expect((await POST(postRequest(`/${phase}`))).status).toBe(403);
    expect(service).not.toHaveBeenCalled();
  });

  test("runs the phase with the service-role client and returns its results", async () => {
    service.mockResolvedValue({ status: "ok", results: [{ id: 7 }], done: true, remaining: 0 });

    const res = await POST(postRequest(`/${phase}`));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ results: [{ id: 7 }], done: true, remaining: 0 });
    expect(service.mock.calls[0]?.[0]).toBe(mocks.adminClient);
  });

  test("returns 500 when the phase cannot fetch its entries", async () => {
    service.mockResolvedValue({ status: "fetch_failed" });
    const res = await POST(postRequest(`/${phase}`));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to fetch" });
  });
});

describe("POST /api/admin/global-sync/metascore skip list", () => {
  const metascore = phaseHandlers.find((handler) => handler.phase === "metascore")!;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.syncMetascoreBatch.mockResolvedValue({
      status: "ok",
      results: [],
      done: true,
      remaining: 0,
    });
  });

  test("passes the games that already failed this run to the phase", async () => {
    await metascore.POST(postRequest("/metascore", { skipIgdbIds: [42] }));
    expect(mocks.syncMetascoreBatch).toHaveBeenCalledWith(mocks.adminClient, [42]);
  });

  test("defaults to an empty skip list", async () => {
    await metascore.POST(postRequest("/metascore"));
    expect(mocks.syncMetascoreBatch).toHaveBeenCalledWith(mocks.adminClient, []);
  });

  test("rejects an invalid skip list", async () => {
    const res = await metascore.POST(postRequest("/metascore", { skipIgdbIds: ["x"] }));
    expect(res.status).toBe(400);
    expect(mocks.syncMetascoreBatch).not.toHaveBeenCalled();
  });
});
