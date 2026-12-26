import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getRecentResults } from "@/lib/services/esportResultsService";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  try {
    const game = new URL(request.url).searchParams.get("game") || undefined;
    const results = await getRecentResults({ game });
    return NextResponse.json(results);
  } catch (error) {
    logger.error("Error in esport results API", { error });
    return NextResponse.json({ error: "Failed to fetch esport results" }, { status: 500 });
  }
});
