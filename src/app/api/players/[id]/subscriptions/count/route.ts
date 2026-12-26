import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { SubscriptionServerService } from "@/lib/services/subscriptionServerService";
import { defineRoute, validationError } from "@/lib/api/route";

/**
 * GET /api/players/[id]/subscriptions/count — Retourne les compteurs
 * d'abonnés (followers) et d'abonnements (following) de [id]. Publique.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const { id: playerId } = params;

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  const counts = await SubscriptionServerService.getCounts(playerId);
  return NextResponse.json(counts);
});
