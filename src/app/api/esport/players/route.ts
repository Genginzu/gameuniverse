import { NextResponse } from "next/server";

import { defineRoute, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getPlayersGames, getPlayersList } from "@/lib/services/esportPlayerService";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const gamesOnly = searchParams.get("games_only") === "true";

  const search = searchParams.get("search") || undefined;
  const game = searchParams.get("game") || undefined;
  const pageParam = searchParams.get("page");
  const limitParam = searchParams.get("limit");
  const page = pageParam ? parseInt(pageParam, 10) : undefined;
  const limit = limitParam ? parseInt(limitParam, 10) : undefined;

  if (!gamesOnly) {
    if (page !== undefined && (isNaN(page) || page < 1)) {
      throw validationError(undefined, "Invalid 'page' parameter");
    }
    if (limit !== undefined && (isNaN(limit) || limit < 1)) {
      throw validationError(undefined, "Invalid 'limit' parameter");
    }
  }

  try {
    // Lightweight branch used by the filter chips on the listing page.
    if (gamesOnly) return NextResponse.json({ games: await getPlayersGames() });
    const listing = await getPlayersList({ search, game, page, limit });
    return NextResponse.json(listing);
  } catch (error) {
    logger.error("Error in esport players API", { error });
    return NextResponse.json({ error: "Failed to fetch esport players" }, { status: 500 });
  }
});
