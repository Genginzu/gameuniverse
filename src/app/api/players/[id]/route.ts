import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";

export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const locale = new URL(request.url).searchParams.get("locale") || "fr";
  const { id: playerId } = params;

  if (!playerId) throw validationError(undefined, "Player ID is required");

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Invalid player ID format");
  }

  const player = await PlayerService.fetchPlayerDetailsFromDB(playerId, locale);
  if (!player) throw notFound("Player not found");

  return NextResponse.json({ player });
});
