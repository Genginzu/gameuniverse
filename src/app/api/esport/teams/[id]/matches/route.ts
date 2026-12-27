import { NextResponse } from "next/server";

import { defineRoute, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getTeamRecentMatches } from "@/lib/services/esportTeamProfileService";

export const GET = defineRoute({ auth: "none" }, async ({ request, params }) => {
  const teamId = parseInt(params.id, 10);
  if (isNaN(teamId)) throw validationError(undefined, "Invalid team ID");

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
    const result = await getTeamRecentMatches(teamId, page, limit);
    return NextResponse.json(result);
  } catch (error) {
    logger.error("Error in esport team matches API", { error });
    return NextResponse.json({ error: "Failed to fetch team matches" }, { status: 500 });
  }
});
