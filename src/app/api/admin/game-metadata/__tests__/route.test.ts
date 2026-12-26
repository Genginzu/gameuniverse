/**
 * Route tests for GET /api/admin/game-metadata: admin gate, listing of the
 * small reference tables and name search of the large ones.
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

const { GET } = await import("@/app/api/admin/game-metadata/route");

const BASE_URL = "http://localhost/api/admin/game-metadata";
const theme = { id: "t1", igdb_id: 1, name: "Action" };
const mode = { id: "m1", igdb_id: 2, name: "Co-op" };
const perspective = { id: "p1", igdb_id: 3, name: "First person" };

describe("GET /api/admin/game-metadata", () => {
  beforeEach(() => {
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

  test("lists themes, game modes and player perspectives", async () => {
    db.current!.enqueue("themes", { data: [theme] });
    db.current!.enqueue("game_modes", { data: [mode] });
    db.current!.enqueue("player_perspectives", { data: [perspective] });

    const res = await GET(new NextRequest(BASE_URL));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      themes: [theme],
      game_modes: [mode],
      player_perspectives: [perspective],
    });
  });

  test("returns 500 when one listed table fails", async () => {
    db.current!.enqueue("game_modes", { error: { message: "boom" } });
    const res = await GET(new NextRequest(BASE_URL));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to fetch metadata" });
  });

  test("searches a large table by name with LIKE wildcards escaped", async () => {
    const franchise = { id: "f1", igdb_id: 9, name: "The Witcher" };
    db.current!.enqueue("franchises", { data: [franchise] });

    const res = await GET(new NextRequest(`${BASE_URL}?kind=franchises&q=%20witch_100%25%20`));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [franchise] });
    expect(db.current!.callsFor("franchises", "ilike")).toEqual([["name", "%witch\\_100\\%%"]]);
    expect(db.current!.callsFor("franchises", "limit")).toEqual([[20]]);
  });

  test("returns no items without querying when the search term is empty", async () => {
    const res = await GET(new NextRequest(`${BASE_URL}?kind=keywords&q=%20%20`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [] });
    expect(db.current!.calls).toHaveLength(0);
  });

  test("rejects a table that is not searchable", async () => {
    const res = await GET(new NextRequest(`${BASE_URL}?kind=profiles&q=admin`));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ code: "validation" });
    expect(db.current!.calls).toHaveLength(0);
  });

  test("returns 500 when the search fails", async () => {
    db.current!.enqueue("series", { error: { message: "boom" } });
    const res = await GET(new NextRequest(`${BASE_URL}?kind=series&q=zelda`));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Failed to search metadata" });
  });
});
