import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { searchPlayersByUsername } from "@/lib/services/playerLookupService";
import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";

/**
 * GET /api/players/search?q=xxx
 * Lightweight player search for mention autocomplete.
 * Returns id, username, avatar_url for matching profiles.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  try {
    const query = request.nextUrl.searchParams.get("q")?.trim() || "";

    if (query.length < 2) {
      return NextResponse.json({ players: [] });
    }

    const supabase = await createRouteHandlerClient();
    const players = await searchPlayersByUsername(supabase, query);

    return NextResponse.json({ players });
  } catch (error) {
    logger.error("Error in player search", { error });
    return NextResponse.json({ players: [] });
  }
});
