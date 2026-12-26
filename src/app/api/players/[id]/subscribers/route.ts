import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { SubscriptionServerService } from "@/lib/services/subscriptionServerService";
import { defineRoute, validationError } from "@/lib/api/route";

/**
 * GET /api/players/[id]/subscribers — Liste des joueurs abonnés à [id].
 * Publique (RLS autorise SELECT pour tous).
 */
export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const { id: playerId } = params;

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  const subscriptions = await SubscriptionServerService.getSubscribers(playerId);
  return NextResponse.json({ subscriptions });
});
