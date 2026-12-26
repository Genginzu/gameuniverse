import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getCalendarGames, getCalendarTournaments } from "@/lib/services/esportCalendarService";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  try {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("games_only") === "true") {
      return NextResponse.json({ games: await getCalendarGames() });
    }
    const game = searchParams.get("game") || undefined;
    const tournaments = await getCalendarTournaments({ game });
    return NextResponse.json({ tournaments });
  } catch (error) {
    logger.error("Error in esport calendar API", { error });
    return NextResponse.json({ error: "Failed to fetch esport calendar" }, { status: 500 });
  }
});
