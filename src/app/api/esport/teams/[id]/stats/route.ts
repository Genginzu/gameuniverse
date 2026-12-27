import { NextResponse } from "next/server";

import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getTeamStats } from "@/lib/services/esportTeamProfileService";

export const GET = defineRoute({ auth: "none" }, async ({ params }) => {
  const teamId = parseInt(params.id, 10);
  if (isNaN(teamId)) throw validationError(undefined, "Invalid team ID");

  let stats: Awaited<ReturnType<typeof getTeamStats>>;
  try {
    stats = await getTeamStats(teamId);
  } catch (error) {
    logger.error("Error in esport team stats API", { error });
    return NextResponse.json({ error: "Failed to fetch team stats" }, { status: 500 });
  }
  if (!stats) throw notFound("Team not found");
  return NextResponse.json({ stats });
});
