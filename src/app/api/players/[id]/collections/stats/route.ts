import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { CollectionAdvancedStatsService } from "@/lib/services/collectionAdvancedStatsService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";

/**
 * GET /api/players/[id]/collections/stats
 *
 * Aggregated advanced statistics across a player's visible collections:
 * genre/platform distribution, average rating, completion rate, total playtime.
 * Owner sees all collections; visitors see public ones only.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, user, params }) => {
  const { id: playerId } = params;

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  const playerExists = await PlayerService.playerExists(playerId);
  if (!playerExists) throw notFound("Player not found");

  const locale = request.nextUrl.searchParams.get("locale") || "fr";
  const isOwner = user?.id === playerId;

  const stats = await CollectionAdvancedStatsService.fetchPlayerAdvancedStats(
    playerId,
    isOwner,
    locale
  );

  return NextResponse.json({ stats });
});
