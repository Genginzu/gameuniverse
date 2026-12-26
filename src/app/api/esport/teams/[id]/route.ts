import { NextResponse } from "next/server";

import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getTeamDetail } from "@/lib/services/esportTeamService";

export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const teamId = parseInt(params.id, 10);
  if (isNaN(teamId)) throw validationError(undefined, "Invalid team ID");

  let team: Awaited<ReturnType<typeof getTeamDetail>>;
  try {
    team = await getTeamDetail(teamId);
  } catch (error) {
    logger.error("Error in esport team detail API", { error });
    return NextResponse.json({ error: "Failed to fetch team" }, { status: 500 });
  }
  if (!team) throw notFound("Team not found");
  return NextResponse.json({ team });
});
