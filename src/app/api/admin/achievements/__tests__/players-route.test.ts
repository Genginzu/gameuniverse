/**
 * Unit tests for GET/POST/DELETE /api/admin/achievements/players
 * Auth, validation, assignment, revocation (durable, exact XP) and rollbacks.
 */

import { describe, test, expect, beforeEach, vi } from "vitest";
import { useTestRouteEnvironment } from "@/test-helpers/route-environment";
import { createSupabaseQueryMock } from "@/test-helpers/supabase-query-mock";

const db = createSupabaseQueryMock();
const routeEnv = useTestRouteEnvironment({ signedInAs: "admin" });

vi.mock("@/lib/supabase-server", () => ({
  createRouteHandlerClient: () => Promise.resolve(db.client),
}));

vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => db.client,
}));

vi.mock("@/lib/logger", () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const { GET, POST, DELETE: DEL } = await import("@/app/api/admin/achievements/players/route");

const BASE_URL = "http://localhost/api/admin/achievements/players";
const USER_ID = "aaaaaaaa-bbbb-4ccc-aaaa-eeeeeeeeeeee";
const ROW = {
  user_id: USER_ID,
  achievement_key: "first_game",
  unlocked_at: "2026-01-01T00:00:00Z",
  xp_awarded: 80,
};

function makeRequest(url: string, init?: RequestInit) {
  return new Request(url, init) as unknown as import("next/server").NextRequest;
}

function jsonReq(method: string, body: object) {
  return makeRequest(BASE_URL, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const action = { userId: USER_ID, achievementKey: "first_game" };
const xpRpcArgs = () => db.callsFor("rpc:add_player_xp", "rpc").map(([args]) => args);

describe("Admin Achievements — Player Achievements (GET/POST/DELETE)", () => {
  beforeEach(() => {
    db.reset();
  });

  describe("GET /api/admin/achievements/players", () => {
    test("returns 401 when signed out", async () => {
      routeEnv.signOut();
      const res = await GET(makeRequest(`${BASE_URL}?userId=${USER_ID}`));
      expect(res.status).toBe(401);
    });

    test("returns 403 without admin auth", async () => {
      routeEnv.signIn("user");
      const res = await GET(makeRequest(BASE_URL));
      expect(res.status).toBe(403);
      expect(await res.json()).toEqual({ error: "Admin access required", code: "forbidden" });
    });

    test("returns 400 when userId is missing", async () => {
      const res = await GET(makeRequest(BASE_URL));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toBe("Invalid input data");
      expect(body.code).toBe("validation");
    });

    test("returns the player's achievements with unlock date and awarded XP", async () => {
      db.enqueue("player_achievements", {
        data: [
          { achievement_key: "first_game", unlocked_at: "2026-01-01T00:00:00Z", xp_awarded: 10 },
          { achievement_key: "legacy", unlocked_at: "2025-01-01T00:00:00Z", xp_awarded: null },
        ],
      });

      const res = await GET(makeRequest(`${BASE_URL}?userId=${USER_ID}`));

      expect(res.status).toBe(200);
      expect((await res.json()).achievements).toEqual([
        { key: "first_game", unlockedAt: "2026-01-01T00:00:00Z", xpAwarded: 10 },
        { key: "legacy", unlockedAt: "2025-01-01T00:00:00Z", xpAwarded: null },
      ]);
    });

    test("returns an empty array when the player has no achievements", async () => {
      db.enqueue("player_achievements", { data: [] });
      const res = await GET(makeRequest(`${BASE_URL}?userId=${USER_ID}`));
      expect((await res.json()).achievements).toEqual([]);
    });
  });

  describe("POST /api/admin/achievements/players", () => {
    test("returns 403 without admin auth", async () => {
      routeEnv.signIn("user");
      const res = await POST(jsonReq("POST", action));
      expect(res.status).toBe(403);
    });

    test("returns 400 with invalid body", async () => {
      const res = await POST(jsonReq("POST", { userId: "not-a-uuid" }));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Invalid request body");
    });

    test("returns 404 when the achievement is not in the catalog", async () => {
      db.enqueue("achievement_catalog", { data: null });
      const res = await POST(jsonReq("POST", { ...action, achievementKey: "nope" }));
      expect(res.status).toBe(404);
      expect((await res.json()).error).toBe("Achievement not found");
    });

    test("returns 409 with reason already_assigned on a unique violation", async () => {
      db.enqueue("achievement_catalog", { data: { xp_value: 50 } });
      db.enqueue("player_achievements", { error: { code: "23505", message: "duplicate" } });

      const res = await POST(jsonReq("POST", action));

      expect(res.status).toBe(409);
      expect(await res.json()).toEqual({
        error: "Achievement already assigned",
        code: "conflict",
        reason: "already_assigned",
      });
      expect(xpRpcArgs()).toEqual([]);
    });

    test("stores the awarded XP, adds it atomically and clears any revocation", async () => {
      db.enqueue("achievement_catalog", { data: { xp_value: 100 } });
      db.enqueue("rpc:add_player_xp", { data: [{ previous_xp: 200, new_xp: 300 }] });

      const res = await POST(jsonReq("POST", action));

      expect(res.status).toBe(201);
      expect(db.callsFor("player_achievements", "insert")[0][0]).toMatchObject({
        user_id: USER_ID,
        achievement_key: "first_game",
        xp_awarded: 100,
      });
      expect(xpRpcArgs()).toEqual([{ p_user_id: USER_ID, p_delta: 100 }]);
      expect(db.callsFor("profiles", "update")[0][0]).toEqual({ level: 6 });
      expect(db.callsFor("player_achievement_revocations", "delete")).toHaveLength(1);
    });

    test("removes the inserted achievement and fails when the XP write fails", async () => {
      db.enqueue("achievement_catalog", { data: { xp_value: 100 } });
      db.enqueue("rpc:add_player_xp", { error: { message: "xp down" } });

      const res = await POST(jsonReq("POST", action));

      expect(res.status).toBe(500);
      expect(db.callsFor("player_achievements", "delete")).toHaveLength(1);
      expect(db.callsFor("player_achievement_revocations", "delete")).toHaveLength(0);
    });
  });

  describe("DELETE /api/admin/achievements/players", () => {
    test("returns 403 without admin auth", async () => {
      routeEnv.signIn("user");
      const res = await DEL(jsonReq("DELETE", action));
      expect(res.status).toBe(403);
    });

    test("returns 400 with invalid body", async () => {
      const res = await DEL(jsonReq("DELETE", {}));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("Invalid request body");
    });

    test("returns 404 when the achievement is not in the catalog", async () => {
      db.enqueue("achievement_catalog", { data: null });
      const res = await DEL(jsonReq("DELETE", { ...action, achievementKey: "nope" }));
      expect(res.status).toBe(404);
      expect((await res.json()).error).toBe("Achievement not found");
    });

    test("returns 404 with reason not_assigned when the player lacks it", async () => {
      db.enqueue("achievement_catalog", { data: { xp_value: 100 } });
      db.enqueue("player_achievements", { data: [] });

      const res = await DEL(jsonReq("DELETE", action));

      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({
        error: "Achievement not assigned to player",
        code: "not_found",
        reason: "not_assigned",
      });
      expect(db.callsFor("player_achievement_revocations", "upsert")).toHaveLength(0);
    });

    test("records the revocation and subtracts the XP granted at unlock", async () => {
      db.enqueue("achievement_catalog", { data: { xp_value: 100 } });
      db.enqueue("player_achievements", { data: [ROW] });
      db.enqueue("rpc:add_player_xp", { data: [{ previous_xp: 300, new_xp: 220 }] });

      const res = await DEL(jsonReq("DELETE", action));

      expect(res.status).toBe(200);
      expect(db.callsFor("player_achievement_revocations", "upsert")[0][0]).toMatchObject({
        user_id: USER_ID,
        achievement_key: "first_game",
      });
      expect(xpRpcArgs()).toEqual([{ p_user_id: USER_ID, p_delta: -80 }]);
    });

    test("falls back to the catalog XP for legacy rows without awarded XP", async () => {
      db.enqueue("achievement_catalog", { data: { xp_value: 100 } });
      db.enqueue("player_achievements", { data: [{ ...ROW, xp_awarded: null }] });

      const res = await DEL(jsonReq("DELETE", action));

      expect(res.status).toBe(200);
      expect(xpRpcArgs()).toEqual([{ p_user_id: USER_ID, p_delta: -100 }]);
    });

    test("restores the achievement when recording the revocation fails", async () => {
      db.enqueue("achievement_catalog", { data: { xp_value: 100 } });
      db.enqueue("player_achievements", { data: [ROW] });
      db.enqueue("player_achievement_revocations", { error: { message: "down" } });

      const res = await DEL(jsonReq("DELETE", action));

      expect(res.status).toBe(500);
      expect(db.callsFor("player_achievements", "insert")[0][0]).toEqual(ROW);
      expect(xpRpcArgs()).toEqual([]);
    });

    test("restores the achievement and drops the revocation when the XP write fails", async () => {
      db.enqueue("achievement_catalog", { data: { xp_value: 100 } });
      db.enqueue("player_achievements", { data: [ROW] });
      db.enqueue("rpc:add_player_xp", { error: { message: "xp down" } });

      const res = await DEL(jsonReq("DELETE", action));

      expect(res.status).toBe(500);
      expect(db.callsFor("player_achievement_revocations", "delete")).toHaveLength(1);
      expect(db.callsFor("player_achievements", "insert")[0][0]).toEqual(ROW);
    });
  });
});
