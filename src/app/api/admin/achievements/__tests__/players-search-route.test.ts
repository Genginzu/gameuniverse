import { describe, test, expect, beforeEach, vi } from "vitest";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";

const db = createSupabaseQueryMock();
const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

vi.mock("@/lib/supabase-server", () => ({
  createRouteHandlerClient: () => Promise.resolve(db.client),
}));

vi.mock("@/lib/logger", () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const { GET } = await import("@/app/api/admin/achievements/players/search/route");

const USER_ID = "aaaaaaaa-bbbb-4ccc-aaaa-eeeeeeeeeeee";

function search(term: string) {
  const url = `http://localhost/api/admin/achievements/players/search?q=${encodeURIComponent(term)}`;
  return GET(new Request(url) as unknown as import("next/server").NextRequest);
}

describe("GET /api/admin/achievements/players/search", () => {
  beforeEach(() => {
    db.reset();
  });

  test("returns 403 for a non-admin", async () => {
    routeEnv.signIn("user");
    expect((await search("ali")).status).toBe(403);
  });

  test("returns an empty list without querying for a blank term", async () => {
    const res = await search("   ");
    expect((await res.json()).players).toEqual([]);
    expect(db.calls).toHaveLength(0);
  });

  test("matches % and _ literally in a username search", async () => {
    db.enqueue("profiles", { data: [] });

    await search("50%_off");

    expect(db.callsFor("profiles", "ilike")[0]).toEqual(["username", "%50\\%\\_off%"]);
  });

  test("looks a UUID up by id and falls back to the id when the username is empty", async () => {
    db.enqueue("profiles", { data: [{ id: USER_ID, username: null, avatar_url: null }] });

    const res = await search(USER_ID);

    expect(db.callsFor("profiles", "eq")[0]).toEqual(["id", USER_ID]);
    expect((await res.json()).players).toEqual([
      { id: USER_ID, username: USER_ID, avatarUrl: null },
    ]);
  });
});
