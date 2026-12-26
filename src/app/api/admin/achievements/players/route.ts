import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { conflict, defineRoute, notFound, validationError } from "@/lib/api/route";
import { playerAchievementActionSchema } from "@/lib/validations/admin-achievement-form";
import {
  assignPlayerAchievement,
  listPlayerAchievementKeys,
  revokePlayerAchievement,
} from "@/lib/services/admin-achievements/playerAchievements";

/**
 * GET /api/admin/achievements/players?userId=<uuid>
 * Returns the list of achievement_keys unlocked by the player.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const userId = new URL(request.url).searchParams.get("userId");
  if (!userId) {
    throw validationError([{ message: "userId is required" }], "Invalid input data");
  }

  const supabase = await createRouteHandlerClient();
  const achievements = await listPlayerAchievementKeys(supabase, userId);
  return NextResponse.json({ achievements });
});

/**
 * POST /api/admin/achievements/players
 * Assign an achievement to a player: insert player_achievements, add XP, update level.
 */
export const POST = defineRoute(
  { auth: "admin", body: playerAchievementActionSchema },
  async ({ body }) => {
    // Admin writes to player_achievements / player_xp / profiles are server-only (issue #372).
    const result = await assignPlayerAchievement(
      getSupabaseAdmin(),
      body.userId,
      body.achievementKey
    );
    if (result.status === "achievement_not_found") throw notFound("Achievement not found");
    if (result.status === "already_assigned") throw conflict("Achievement already assigned");
    return NextResponse.json({ success: true }, { status: 201 });
  }
);

/**
 * DELETE /api/admin/achievements/players
 * Revoke an achievement from a player: remove player_achievements, subtract XP, update level.
 */
export const DELETE = defineRoute(
  { auth: "admin", body: playerAchievementActionSchema },
  async ({ body }) => {
    const result = await revokePlayerAchievement(
      getSupabaseAdmin(),
      body.userId,
      body.achievementKey
    );
    if (result.status === "achievement_not_found") throw notFound("Achievement not found");
    if (result.status === "not_assigned") throw notFound("Achievement not assigned to player");
    return NextResponse.json({ success: true });
  }
);
