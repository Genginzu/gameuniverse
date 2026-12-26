import { NextResponse } from "next/server";

import { defineRoute, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getPlayerStats } from "@/lib/services/esportPlayerHistoryService";

export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const playerId = parseInt(params.id, 10);
  if (isNaN(playerId)) throw validationError(undefined, "Invalid player ID");

  try {
    const stats = await getPlayerStats(playerId);
    return NextResponse.json({ stats });
  } catch (error) {
    logger.error("Error in esport player stats API", { error });
    return NextResponse.json({ error: "Failed to fetch player stats" }, { status: 500 });
  }
});
