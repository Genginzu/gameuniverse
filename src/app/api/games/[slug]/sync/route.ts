import { NextResponse } from "next/server";

import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { startGameSync } from "@/lib/services/game-catalog/gameSyncTrigger";
import { lookupGameSyncTarget } from "@/lib/services/game-catalog/lookupGame";
import { createRouteHandlerClient } from "@/lib/supabase-server";

/**
 * POST /api/games/[slug]/sync
 *
 * Triggers a background synchronization of a game with IGDB data.
 * Uses the same sync engine as the admin panel (igdb-sync) so results
 * are identical regardless of the entry point.
 *
 * Metascore is fetched from Metacritic (handled by igdb-sync metascore field).
 * Overridden fields (manually edited by admins) are preserved.
 *
 * Writes only succeed for admins (RLS), so restrict the IGDB / Metacritic
 * calls to them too instead of letting anyone burn the API quotas.
 */
export const POST = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { slug } = params;

  if (!slug) {
    throw validationError(undefined, "Game slug is required");
  }

  const supabase = await createRouteHandlerClient();
  const lookup = await lookupGameSyncTarget(supabase, slug);

  if (lookup.status === "not_found") throw notFound("Game not found");
  if (lookup.status === "error") {
    logger.error("Error fetching game for sync", { error: lookup.error });
    return NextResponse.json({ error: "Failed to fetch game" }, { status: 500 });
  }

  const game = lookup.game;
  if (!game.igdb_id) {
    throw validationError(undefined, "Game has no IGDB ID and cannot be synchronized");
  }

  startGameSync(supabase, slug, game.id, game.igdb_id);

  return NextResponse.json(
    {
      success: true,
      message: "Sync initiated",
      gameId: game.id,
      igdbId: game.igdb_id,
    },
    { status: 202 }
  );
});
