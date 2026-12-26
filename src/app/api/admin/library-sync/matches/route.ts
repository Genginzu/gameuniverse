import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import {
  PLATFORM_MATCH_PAGE_SIZE,
  linkPlatformMatch,
  listPlatformMatches,
} from "@/lib/services/adminPlatformMatchService";

/** Linking may import a game from IGDB, which can take a few seconds. */
export const maxDuration = 60;

/**
 * Admin management of the shared platform → game match cache
 * (`platform_game_matches`). Lets an admin review titles reported by connected
 * platforms that couldn't be auto-matched to an IGDB game and link them
 * manually. Once linked, every player's next sync picks up the match.
 */

const linkMatchSchema = z.object({
  platform: z.string().optional(),
  sourceId: z.string().optional(),
  gameId: z.string().nullable().optional(),
  igdbId: z.number().nullable().optional(),
});

/**
 * GET /api/admin/library-sync/matches
 *   ?platform=steam|xbox|playstation
 *   &status=unmatched|matched|all   (default: unmatched)
 *   &search=<name>
 *   &page=1
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);

  const supabase = await createRouteHandlerClient();
  const result = await listPlatformMatches(getSupabaseAdmin(), supabase, {
    platform: searchParams.get("platform")?.trim() || null,
    status: (searchParams.get("status") || "unmatched").toLowerCase(),
    search: searchParams.get("search")?.trim() || null,
    locale: searchParams.get("locale") || "fr",
    page,
  });
  if (!result) return NextResponse.json({ error: "Query failed" }, { status: 500 });

  return NextResponse.json({
    matches: result.matches,
    total: result.total,
    page,
    pageSize: PLATFORM_MATCH_PAGE_SIZE,
  });
});

/**
 * PATCH /api/admin/library-sync/matches
 * Body: { platform, sourceId, gameId? , igdbId? }
 *   - gameId: link to an existing local game (null clears the link)
 *   - igdbId: link to an IGDB game, importing it locally first if needed
 *
 * Writes use the service role since `platform_game_matches` is
 * service-role-write-only.
 */
export const PATCH = defineRoute({ auth: "admin", body: linkMatchSchema }, async ({ body }) => {
  const { platform, sourceId, gameId, igdbId } = body;
  if (!platform || !sourceId) {
    throw validationError(undefined, "platform and sourceId are required");
  }

  const result = await linkPlatformMatch(getSupabaseAdmin(), {
    platform,
    sourceId,
    gameId,
    igdbId,
  });
  switch (result.status) {
    case "import_failed":
      return NextResponse.json({ error: result.message }, { status: 502 });
    case "imported_missing":
      return NextResponse.json({ error: "Imported game not found" }, { status: 500 });
    case "game_not_found":
      throw notFound("Game not found");
    case "update_failed":
      return NextResponse.json({ error: "Update failed" }, { status: 500 });
    default:
      return NextResponse.json({
        success: true,
        gameId: result.gameId,
        backfilled: result.backfilled,
      });
  }
});
