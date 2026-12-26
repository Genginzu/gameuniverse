import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getTeamsList } from "@/lib/services/esportTeamService";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  try {
    const search = new URL(request.url).searchParams.get("search") || undefined;
    const teams = await getTeamsList({ search });
    return NextResponse.json({ teams });
  } catch (error) {
    logger.error("Error in esport teams API", { error });
    return NextResponse.json({ error: "Failed to fetch esport teams" }, { status: 500 });
  }
});
