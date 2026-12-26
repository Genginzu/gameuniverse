import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { LibraryComparisonService } from "@/lib/services/libraryComparisonService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";

/**
 * GET /api/players/[id]/common-games
 * Returns the common games between the authenticated user and the target player.
 * Query params: locale (default "fr"), page (default 1)
 */
export const GET = defineRoute({ auth: "required" }, async ({ request, user, params }) => {
  const { id: targetPlayerId } = params;

  if (!PlayerService.validatePlayerId(targetPlayerId)) {
    throw validationError(undefined, "Invalid player ID format");
  }

  if (user.id === targetPlayerId) {
    throw validationError(undefined, "Cannot compare with yourself");
  }

  const exists = await PlayerService.playerExists(targetPlayerId);
  if (!exists) throw notFound("Player not found");

  const { searchParams } = request.nextUrl;
  const locale = searchParams.get("locale") || "fr";
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);

  const result = await LibraryComparisonService.getCommonGames(
    user.id,
    targetPlayerId,
    locale,
    page
  );

  return NextResponse.json(result);
});
