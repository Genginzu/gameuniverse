/**
 * Route tests for /api/admin/groups and /api/admin/groups/[id]: admin gate,
 * listing through `adminGroupService`, suspension and deletion.
 */
import { describe, test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

const { db } = vi.hoisted(() => ({
  db: { current: null as ReturnType<typeof createSupabaseQueryMock> | null },
}));

const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

vi.mock("@/lib/supabase-server", () => ({
  createRouteHandlerClient: vi.fn(async () => db.current!.client),
}));

vi.mock("@/lib/services/userEmailsServerService", () => ({
  fetchUserEmails: vi.fn(async () => new Map([["owner-1", "owner@test.com"]])),
}));

vi.mock("@/lib/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const { GET } = await import("@/app/api/admin/groups/route");
const { PATCH, DELETE } = await import("@/app/api/admin/groups/[id]/route");

const BASE_URL = "http://localhost/api/admin/groups";
const params = { params: Promise.resolve({ id: "group-1" }) };

const groupRow = {
  id: "group-1",
  name: "Speedrunners",
  slug: "speedrunners",
  visibility: "public",
  created_at: "2026-01-01T00:00:00Z",
  owner_id: "owner-1",
  group_members: [{ id: "m1" }, { id: "m2" }, { id: "m3" }],
  owner: { username: "owner" },
};

function patchRequest(body: object) {
  return new NextRequest(`${BASE_URL}/group-1`, { method: "PATCH", body: JSON.stringify(body) });
}

function deleteRequest() {
  return new NextRequest(`${BASE_URL}/group-1`, { method: "DELETE" });
}

describe("GET /api/admin/groups", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.current = createSupabaseQueryMock();
  });

  test("returns 401 when signed out", async () => {
    routeEnv.signOut();
    expect((await GET(new NextRequest(BASE_URL))).status).toBe(401);
    expect(db.current!.calls).toHaveLength(0);
  });

  test("returns 403 for a non-admin", async () => {
    routeEnv.signIn("user");
    const res = await GET(new NextRequest(BASE_URL));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
  });

  test("lists groups with member count, owner name and owner email", async () => {
    db.current!.enqueue("groups", { data: [groupRow], count: 45 });

    const res = await GET(
      new NextRequest(`${BASE_URL}?page=2&search=%20speed%20&sort_by=name&sort_order=asc`)
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      groups: [
        {
          id: "group-1",
          name: "Speedrunners",
          slug: "speedrunners",
          visibility: "public",
          membersCount: 3,
          ownerName: "owner",
          ownerEmail: "owner@test.com",
          createdAt: "2026-01-01T00:00:00Z",
        },
      ],
      pagination: {
        currentPage: 2,
        totalPages: 3,
        totalCount: 45,
        limit: 20,
        hasNextPage: true,
        hasPreviousPage: true,
      },
    });
    expect(db.current!.callsFor("groups", "ilike")).toEqual([["name", "%speed%"]]);
    expect(db.current!.callsFor("groups", "order")).toEqual([["name", { ascending: true }]]);
    expect(db.current!.callsFor("groups", "range")).toEqual([[20, 39]]);
  });

  test("sorts by creation date, newest first, by default", async () => {
    db.current!.enqueue("groups", { data: [], count: 0 });

    await GET(new NextRequest(`${BASE_URL}?sort_by=owner_id`));

    expect(db.current!.callsFor("groups", "order")).toEqual([["created_at", { ascending: false }]]);
  });

  test("returns an empty list when the groups table does not exist", async () => {
    db.current!.enqueue("groups", { error: { code: "PGRST205" } });

    const res = await GET(new NextRequest(`${BASE_URL}?page=3`));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.groups).toEqual([]);
    expect(body.pagination).toMatchObject({ currentPage: 1, totalPages: 1, totalCount: 0 });
  });

  test("returns 500 when the query fails", async () => {
    db.current!.enqueue("groups", { error: { code: "XX000", message: "boom" } });
    const res = await GET(new NextRequest(BASE_URL));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to fetch groups" });
  });
});

describe("PATCH /api/admin/groups/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.current = createSupabaseQueryMock();
  });

  test("returns 403 for a non-admin and writes nothing", async () => {
    routeEnv.signIn("user");
    expect((await PATCH(patchRequest({ visibility: "private" }), params)).status).toBe(403);
    expect(db.current!.calls).toHaveLength(0);
  });

  test("suspends a group by making it private", async () => {
    db.current!.enqueue("groups", { data: { id: "group-1" } }, { data: null });

    const res = await PATCH(patchRequest({ visibility: "private" }), params);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(db.current!.callsFor("groups", "update")).toEqual([[{ visibility: "private" }]]);
    expect(db.current!.callsFor("groups", "eq")).toContainEqual(["id", "group-1"]);
  });

  test("rejects an unknown visibility", async () => {
    const res = await PATCH(patchRequest({ visibility: "hidden" }), params);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "validation" });
    expect(db.current!.calls).toHaveLength(0);
  });

  test("returns 404 when the group does not exist", async () => {
    db.current!.enqueue("groups", { data: null });

    const res = await PATCH(patchRequest({ visibility: "public" }), params);

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Group not found", code: "not_found" });
    expect(db.current!.callsFor("groups", "update")).toHaveLength(0);
  });

  test("returns 500 when the update fails", async () => {
    db.current!.enqueue("groups", { data: { id: "group-1" } }, { error: { message: "boom" } });
    const res = await PATCH(patchRequest({ visibility: "public" }), params);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to update group" });
  });
});

describe("DELETE /api/admin/groups/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.current = createSupabaseQueryMock();
  });

  test("returns 401 when signed out and deletes nothing", async () => {
    routeEnv.signOut();
    expect((await DELETE(deleteRequest(), params)).status).toBe(401);
    expect(db.current!.calls).toHaveLength(0);
  });

  test("deletes an existing group", async () => {
    db.current!.enqueue("groups", { data: { id: "group-1" } }, { data: null });

    const res = await DELETE(deleteRequest(), params);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });
    expect(db.current!.callsFor("groups", "delete")).toHaveLength(1);
  });

  test("returns 404 when the group does not exist", async () => {
    db.current!.enqueue("groups", { data: null });
    const res = await DELETE(deleteRequest(), params);
    expect(res.status).toBe(404);
    expect(db.current!.callsFor("groups", "delete")).toHaveLength(0);
  });

  test("returns 500 when the delete fails", async () => {
    db.current!.enqueue("groups", { data: { id: "group-1" } }, { error: { message: "boom" } });
    const res = await DELETE(deleteRequest(), params);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to delete group" });
  });
});
