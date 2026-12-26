import { NextResponse } from "next/server";

import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { rewardActivity } from "@/lib/services/activityRewards";
import { savePlaytime, type PlaytimeSaveResult } from "@/lib/services/game-catalog/gamePlaytimeSave";
import { fetchPlaytimeStats } from "@/lib/services/game-catalog/gamePlaytimeStats";
import { resolveGameId } from "@/lib/services/game-catalog/lookupGame";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { playerPlaytimeSchema } from "@/lib/validations/player-playtime";

const SAVE_FAILURES: Record<Exclude<PlaytimeSaveResult, "saved">, [string, number]> = {
  update_failed: ["Failed to update playtime", 500],
  insert_failed: ["Failed to save playtime", 500],
  unavailable: ["Feature not available", 503],
};

/**
 * GET /api/games/[slug]/playtime
 */
export const GET = defineRoute({ auth: "optional" }, async ({ user, params }) => {
  if (!params.slug) throw validationError(undefined, "Game slug is required");

  let stats: Awaited<ReturnType<typeof fetchPlaytimeStats>> | null;
  try {
    const supabase = await createRouteHandlerClient();
    const gameId = await resolveGameId(supabase, params.slug);
    stats = gameId ? await fetchPlaytimeStats(supabase, gameId, user?.id ?? null) : null;
  } catch (error) {
    logger.error("Error fetching player playtime stats", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  if (!stats) throw notFound("Game not found");
  return NextResponse.json(stats);
});

/**
 * POST /api/games/[slug]/playtime
 */
export const POST = defineRoute(
  { auth: "required", rateLimit: "gameSession", body: playerPlaytimeSchema },
  async ({ user, params, body }) => {
    if (!params.slug) {
      throw validationError(undefined, "Game slug is required");
    }

    const supabase = await createRouteHandlerClient();
    const gameId = await resolveGameId(supabase, params.slug);
    if (!gameId) {
      throw notFound("Game not found");
    }

    const result = await savePlaytime(supabase, user.id, gameId, body);
    if (result !== "saved") {
      const [error, status] = SAVE_FAILURES[result];
      return NextResponse.json({ error }, { status });
    }

    const stats = await fetchPlaytimeStats(supabase, gameId, user.id);

    await rewardActivity({ kind: "playtime_logged", userId: user.id });

    return NextResponse.json(stats);
  }
);
