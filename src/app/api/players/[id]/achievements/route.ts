import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { AchievementService } from "@/lib/services/achievementService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";

/**
 * GET /api/players/[id]/achievements
 *
 * Retourne la liste complète des succès du catalogue avec le statut
 * débloqué/verrouillé pour le joueur spécifié.
 *
 * Query params:
 *  - locale (string, default "fr") — langue pour les traductions
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const { id: playerId } = params;

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Invalid player ID format");
  }

  const playerExists = await PlayerService.playerExists(playerId);
  if (!playerExists) throw notFound("Player not found");

  const locale = request.nextUrl.searchParams.get("locale") || "fr";
  const achievements = await AchievementService.fetchPlayerAchievements(playerId, locale);

  return NextResponse.json({ achievements });
});
