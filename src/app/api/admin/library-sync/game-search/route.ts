import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { searchGameLinkCandidates } from "@/lib/services/library-sync/gameLinkSearch";
import { logger } from "@/lib/logger";

/** Paging through every IGDB match of a short query can take several seconds. */
export const maxDuration = 60;

/**
 * GET /api/admin/library-sync/game-search?q=<name>&locale=fr
 *
 * Every site game and every IGDB game whose title contains all query words,
 * ranked by closeness to the query. Used to link an unmatched platform title.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim() ?? "";
  const locale = searchParams.get("locale") === "en" ? "en" : "fr";

  if (query.length < 2) return NextResponse.json([]);

  try {
    return NextResponse.json(await searchGameLinkCandidates(getSupabaseAdmin(), query, locale));
  } catch (error) {
    logger.error("Admin game link search failed", { error });
    return NextResponse.json({ error: "Game search failed" }, { status: 502 });
  }
});
