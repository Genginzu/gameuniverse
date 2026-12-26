import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { PlayerStatsService } from "@/lib/services/playerStatsService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";

const YEAR_REGEX = /^\d{4}$/;

export const GET = defineRoute({ auth: "optional" }, async ({ request, user, params }) => {
  const { id: playerId, year: yearStr } = params;
  const locale = request.nextUrl.searchParams.get("locale") || "fr";

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  if (!YEAR_REGEX.test(yearStr)) {
    throw validationError(undefined, "Format d'année invalide");
  }

  const year = parseInt(yearStr, 10);

  if (year > new Date().getFullYear()) {
    throw validationError(undefined, "L'année demandée est dans le futur");
  }

  const visitorId = user?.id ?? null;
  const yearReview = await PlayerStatsService.fetchYearInReview(
    playerId,
    year,
    locale,
    visitorId
  );

  if (yearReview === null) {
    const playerExists = await PlayerService.playerExists(playerId);
    if (!playerExists) throw notFound("Joueur non trouvé");
    return NextResponse.json({ yearReview: null, private: true });
  }

  return NextResponse.json({ yearReview });
});
