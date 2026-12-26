import { NextResponse } from "next/server";

import { defineRoute, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getPlayerRecentMatches } from "@/lib/services/esportPlayerMatchesService";

export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const playerId = parseInt(params.id, 10);
  if (isNaN(playerId)) throw validationError(undefined, "Invalid player ID");

  const { searchParams } = new URL(request.url);
  const pageParam = searchParams.get("page");
  const limitParam = searchParams.get("limit");
  const page = pageParam ? parseInt(pageParam, 10) : undefined;
  const limit = limitParam ? parseInt(limitParam, 10) : undefined;

  if (page !== undefined && (isNaN(page) || page < 1)) {
    throw validationError(undefined, "Invalid 'page' parameter");
  }
  if (limit !== undefined && (isNaN(limit) || limit < 1)) {
    throw validationError(undefined, "Invalid 'limit' parameter");
  }

  try {
    const result = await getPlayerRecentMatches(playerId, page, limit);
    return NextResponse.json(result);
  } catch (error) {
    logger.error("Error in esport player matches API", { error });
    return NextResponse.json({ error: "Failed to fetch player matches" }, { status: 500 });
  }
});
