import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { AchievementService } from "@/lib/services/achievementService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";

/**
 * GET /api/players/[id]/xp
 *
 * Retourne les stats XP/niveau d'un joueur :
 * xpTotal, level, currentLevelXp, nextLevelXp, progressPercent.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const { id: playerId } = params;

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Invalid player ID format");
  }

  const playerExists = await PlayerService.playerExists(playerId);
  if (!playerExists) throw notFound("Player not found");

  const xpStats = await AchievementService.fetchPlayerXp(playerId);
  return NextResponse.json(xpStats);
});
