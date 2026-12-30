import { describe, test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";

const mocks = vi.hoisted(() => ({ setAdminGameMetascore: vi.fn() }));
const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

vi.mock("@/lib/services/admin-games/setAdminGameMetascore", () => ({
  setAdminGameMetascore: mocks.setAdminGameMetascore,
}));

const { PUT } = await import("@/app/api/admin/games/[id]/metascore/route");

const GAME_ID = "00000000-0000-0000-0000-000000000001";
const ctx = { params: Promise.resolve({ id: GAME_ID }) };

function putRequest(body: unknown) {
  return new NextRequest(`http://localhost/api/admin/games/${GAME_ID}/metascore`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  mocks.setAdminGameMetascore.mockReset();
});

describe("PUT /api/admin/games/[id]/metascore", () => {
  test("returns 403 for a non-admin and writes nothing", async () => {
    routeEnv.signIn("user");
    const res = await PUT(putRequest({ metascore: 80 }), ctx);
    expect(res.status).toBe(403);
    expect(mocks.setAdminGameMetascore).not.toHaveBeenCalled();
  });

  test("saves the metascore of the game", async () => {
    mocks.setAdminGameMetascore.mockResolvedValue({
      ok: true,
      value: { gameId: GAME_ID, metascore: 80, tbd: false },
    });

    const res = await PUT(putRequest({ metascore: 80 }), ctx);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ gameId: GAME_ID, metascore: 80, tbd: false });
    expect(mocks.setAdminGameMetascore).toHaveBeenCalledWith(
      GAME_ID,
      { metascore: 80, tbd: false },
      expect.any(String)
    );
  });

  test("marks the game TBD without a score", async () => {
    mocks.setAdminGameMetascore.mockResolvedValue({
      ok: true,
      value: { gameId: GAME_ID, metascore: null, tbd: true },
    });

    const res = await PUT(putRequest({ tbd: true }), ctx);

    expect(res.status).toBe(200);
    expect(mocks.setAdminGameMetascore).toHaveBeenCalledWith(
      GAME_ID,
      { metascore: null, tbd: true },
      expect.any(String)
    );
  });

  test.each([
    [{ metascore: -1 }],
    [{ metascore: 101 }],
    [{ metascore: 7.5 }],
    [{ metascore: "80" }],
    [{ metascore: 80, tbd: true }],
    [{}],
  ])("rejects the body %p", async (body) => {
    const res = await PUT(putRequest(body), ctx);
    expect(res.status).toBe(400);
    expect(mocks.setAdminGameMetascore).not.toHaveBeenCalled();
  });

  test("returns 404 when the game does not exist", async () => {
    mocks.setAdminGameMetascore.mockResolvedValue({
      ok: false,
      reason: "not_found",
      message: "Game not found",
    });
    const res = await PUT(putRequest({ metascore: 80 }), ctx);
    expect(res.status).toBe(404);
  });
});
