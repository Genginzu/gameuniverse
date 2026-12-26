import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { parsePaginationParams } from "@/lib/api-utils";
import { logger } from "@/lib/logger";
import { UPCOMING_PAGE_SIZE } from "@/lib/listing/resources/games";
import {
  listUpcomingGames,
  type UpcomingGamesResult,
} from "@/lib/services/game-catalog/upcomingGames";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  let result: UpcomingGamesResult;
  try {
    const { searchParams } = new URL(request.url);
    const supabase = await createRouteHandlerClient();
    result = await listUpcomingGames(supabase, {
      locale: searchParams.get("locale") || "fr",
      ...parsePaginationParams(searchParams, { maxLimit: UPCOMING_PAGE_SIZE }),
      genre: searchParams.get("genre") || "",
      platform: searchParams.get("platform") || "",
      month: searchParams.get("month") || "",
    });
  } catch (error) {
    logger.error("Error in upcoming API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  if (result.status === "error") {
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
  return NextResponse.json(result.body);
});
