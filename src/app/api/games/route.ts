import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { unauthorized } from "@/lib/api/route/routeErrors";
import { handleApiError } from "@/lib/api-utils";
import { logger } from "@/lib/logger";
import {
  listGames,
  parseGamesListingParams,
  type GamesListingResult,
} from "@/lib/services/game-catalog/gamesListing";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const GET = defineRoute({ auth: "optional" }, async ({ request, user }) => {
  const params = parseGamesListingParams(new URL(request.url).searchParams);
  const userId = params.inLibrary ? (user?.id ?? null) : null;
  if (params.inLibrary && !userId) throw unauthorized();

  let result: GamesListingResult;
  try {
    const supabase = await createRouteHandlerClient();
    result = await listGames(supabase, params, userId);
  } catch (error) {
    logger.error("Error in games API", { error });
    return NextResponse.json(handleApiError(error, "Failed to fetch games"), { status: 500 });
  }

  if (result.status === "error") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json(result.body);
});
