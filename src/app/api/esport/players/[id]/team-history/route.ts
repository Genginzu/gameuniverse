import { NextResponse } from "next/server";

import { defineRoute, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getPlayerTeamHistory } from "@/lib/services/esportPlayerHistoryService";

export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const playerId = parseInt(params.id, 10);
  if (isNaN(playerId)) throw validationError(undefined, "Invalid player ID");

  try {
    const history = await getPlayerTeamHistory(playerId);
    return NextResponse.json({ history });
  } catch (error) {
    logger.error("Error in esport player team-history API", { error });
    return NextResponse.json({ error: "Failed to fetch team history" }, { status: 500 });
  }
});
