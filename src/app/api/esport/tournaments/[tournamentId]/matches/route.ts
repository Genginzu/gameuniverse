import { NextResponse } from "next/server";

import { defineRoute, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getTournamentMatches } from "@/lib/services/esport/tournamentMatches";

export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const id = parseInt(params.tournamentId, 10);
  if (isNaN(id)) throw validationError(undefined, "Invalid tournament ID");

  try {
    const matches = await getTournamentMatches(id);
    return NextResponse.json({ matches });
  } catch (error) {
    logger.error("Error fetching tournament matches", { error });
    return NextResponse.json({ error: "Failed to fetch matches" }, { status: 500 });
  }
});
