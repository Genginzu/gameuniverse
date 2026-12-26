import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getTrendingGameRails } from "@/lib/services/game-catalog/trendingGames";
import { createRouteHandlerClient } from "@/lib/supabase-server";

const DEFAULT_LIMIT = 12;

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  try {
    const { searchParams } = new URL(request.url);
    const locale = searchParams.get("locale") || "fr";
    const limit = Math.min(parseInt(searchParams.get("limit") || String(DEFAULT_LIMIT), 10), 30);

    const supabase = await createRouteHandlerClient();
    return NextResponse.json(await getTrendingGameRails(supabase, locale, limit));
  } catch (error) {
    logger.error("Error in trending API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
