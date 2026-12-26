import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { PlayerStatsService } from "@/lib/services/playerStatsService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";

export const GET = defineRoute({ auth: "optional" }, async ({ request, user, params }) => {
  const locale = request.nextUrl.searchParams.get("locale") || "fr";
  const { id: playerId } = params;

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  const visitorId = user?.id ?? null;
  const stats = await PlayerStatsService.fetchEnrichedStats(playerId, locale, visitorId);

  if (stats === null) {
    const playerExists = await PlayerService.playerExists(playerId);
    if (!playerExists) throw notFound("Joueur non trouvé");
    return NextResponse.json({ stats: null, private: true });
  }

  return NextResponse.json({ stats });
});
