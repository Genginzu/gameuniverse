import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getLiveMatches } from "@/lib/services/esportLiveService";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  try {
    const game = new URL(request.url).searchParams.get("game") || undefined;
    const matches = await getLiveMatches({ game });
    return NextResponse.json({ matches });
  } catch (error) {
    logger.error("Error in esport live API", { error });
    return NextResponse.json({ error: "Failed to fetch live matches" }, { status: 500 });
  }
});
