/**
 * Route tests for the admin PandaScore sync routes (full-sync, sync-jobs,
 * sync-history): admin gate, input parsing and the HTTP mapping of
 * `adminSyncJobs` results.
 */
import { describe, test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

const mocks = vi.hoisted(() => ({
  adminClient: { tag: "service-role" },
  startFullSync: vi.fn(),
  listSyncJobs: vi.fn(),
  getSyncHistory: vi.fn(),
}));

const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: () => mocks.adminClient }));
vi.mock("@/lib/services/esport/adminSyncJobs", () => ({
  startFullSync: mocks.startFullSync,
  listSyncJobs: mocks.listSyncJobs,
  getSyncHistory: mocks.getSyncHistory,
}));

const { POST: fullSync } = await import("@/app/api/admin/esport/full-sync/route");
const { GET: syncJobs } = await import("@/app/api/admin/esport/sync-jobs/route");
const { GET: syncHistory } = await import("@/app/api/admin/esport/sync-history/route");

const BASE_URL = "http://localhost/api/admin/esport";

function fullSyncRequest(body?: string) {
  return new NextRequest(`${BASE_URL}/full-sync`, { method: "POST", body });
}

describe("POST /api/admin/esport/full-sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 401 when signed out and starts nothing", async () => {
    routeEnv.signOut();
    expect((await fullSync(fullSyncRequest("{}"))).status).toBe(401);
    expect(mocks.startFullSync).not.toHaveBeenCalled();
  });

  test("returns 403 for a non-admin", async () => {
    routeEnv.signIn("user");
    const res = await fullSync(fullSyncRequest("{}"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
  });

  test("starts a filtered job and returns its id with 201", async () => {
    mocks.startFullSync.mockResolvedValue({ status: "started", jobId: "job-1" });

    const res = await fullSync(fullSyncRequest(JSON.stringify({ game: "LoL", entity: "teams" })));

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ jobId: "job-1" });
    expect(mocks.startFullSync).toHaveBeenCalledWith(mocks.adminClient, {
      game: "LoL",
      entity: "teams",
    });
  });

  test("starts an unfiltered job when the body is malformed or the filters are invalid", async () => {
    mocks.startFullSync.mockResolvedValue({ status: "started", jobId: "job-2" });

    await fullSync(fullSyncRequest("not json"));
    await fullSync(fullSyncRequest(JSON.stringify({ game: 42, entity: "coaches" })));

    expect(mocks.startFullSync).toHaveBeenNthCalledWith(1, mocks.adminClient, {
      game: null,
      entity: null,
    });
    expect(mocks.startFullSync).toHaveBeenNthCalledWith(2, mocks.adminClient, {
      game: null,
      entity: null,
    });
  });

  test("returns 409 with the running job when one is already in progress", async () => {
    mocks.startFullSync.mockResolvedValue({
      status: "in_progress",
      existingJobId: "job-0",
      existingStatus: "running",
    });

    const res = await fullSync(fullSyncRequest("{}"));

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      error: "A sync job is already in progress",
      code: "conflict",
      existingJobId: "job-0",
      existingStatus: "running",
    });
  });

  test("returns 500 when the job cannot be created", async () => {
    mocks.startFullSync.mockResolvedValue({ status: "failed" });
    const res = await fullSync(fullSyncRequest("{}"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to create sync job" });
  });
});

describe("GET /api/admin/esport/sync-jobs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 403 for a non-admin", async () => {
    routeEnv.signIn("user");
    expect((await syncJobs(new NextRequest(`${BASE_URL}/sync-jobs`))).status).toBe(403);
    expect(mocks.listSyncJobs).not.toHaveBeenCalled();
  });

  test("lists the latest 10 jobs by default", async () => {
    mocks.listSyncJobs.mockResolvedValue([{ id: "job-1" }]);

    const res = await syncJobs(new NextRequest(`${BASE_URL}/sync-jobs`));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ jobs: [{ id: "job-1" }] });
    expect(mocks.listSyncJobs).toHaveBeenCalledWith(mocks.adminClient, 10);
  });

  test("clamps the limit between 1 and 50", async () => {
    mocks.listSyncJobs.mockResolvedValue([]);

    await syncJobs(new NextRequest(`${BASE_URL}/sync-jobs?limit=500`));
    await syncJobs(new NextRequest(`${BASE_URL}/sync-jobs?limit=0`));

    expect(mocks.listSyncJobs).toHaveBeenNthCalledWith(1, mocks.adminClient, 50);
    expect(mocks.listSyncJobs).toHaveBeenNthCalledWith(2, mocks.adminClient, 1);
  });

  test("returns 500 when the jobs cannot be listed", async () => {
    mocks.listSyncJobs.mockResolvedValue(null);
    const res = await syncJobs(new NextRequest(`${BASE_URL}/sync-jobs`));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to list sync jobs" });
  });
});

describe("GET /api/admin/esport/sync-history", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("returns 401 when signed out", async () => {
    routeEnv.signOut();
    expect((await syncHistory(new NextRequest(`${BASE_URL}/sync-history`))).status).toBe(401);
    expect(mocks.getSyncHistory).not.toHaveBeenCalled();
  });

  test("returns the merged history for the requested page", async () => {
    const history = { runs: [{ id: "run-1" }], total: 1, page: 2, totalPages: 1 };
    mocks.getSyncHistory.mockResolvedValue(history);

    const res = await syncHistory(new NextRequest(`${BASE_URL}/sync-history?page=2&limit=500`));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(history);
    expect(mocks.getSyncHistory).toHaveBeenCalledWith(mocks.adminClient, 2, 100);
  });

  test("defaults to page 1 with 20 runs", async () => {
    mocks.getSyncHistory.mockResolvedValue({ runs: [], total: 0, page: 1, totalPages: 0 });

    await syncHistory(new NextRequest(`${BASE_URL}/sync-history?page=0`));

    expect(mocks.getSyncHistory).toHaveBeenCalledWith(mocks.adminClient, 1, 20);
  });
});
