import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { DashboardStatsService } from "@/lib/services/dashboardStatsService";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { isStatsPrivate } from "@/lib/services/playerStatsDbHelpers";
import { validatePlayerId } from "@/lib/utils/statsFormatters";
import { defineRoute, notFound, validationError } from "@/lib/api/route";

export const GET = defineRoute({ auth: "optional" }, async ({ request, user, params }) => {
  const locale = request.nextUrl.searchParams.get("locale") || "fr";
  const { id: playerId } = params;

  if (!validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  const visitorId = user?.id ?? null;

  const playerExists = await PlayerService.playerExists(playerId);
  if (!playerExists) throw notFound("Joueur non trouvé");

  const isOwner = visitorId === playerId;
  if (!isOwner) {
    const supabase = await createRouteHandlerClient();
    const isPrivate = await isStatsPrivate(supabase, playerId);
    if (isPrivate) {
      return NextResponse.json({ stats: null, private: true });
    }
  }

  const stats = await DashboardStatsService.fetchAllStats(playerId, locale);
  return NextResponse.json(stats);
});
