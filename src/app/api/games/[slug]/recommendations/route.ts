import { NextResponse } from "next/server";

import { defineRoute, notFound } from "@/lib/api/route";
import { resolveGameId } from "@/lib/services/game-catalog/lookupGame";
import { asRecommendationClient } from "@/lib/services/recommendation/client";
import { getRecommendationsForGame } from "@/lib/services/recommendationService";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { recommendationQuerySchema } from "@/lib/validations/recommendation";

// GET /api/games/[slug]/recommendations?limit=&locale= — games like this one.
// Signed-in callers do not get games from their library or dismissed ones
// (filtered by recommend_similar_games through auth.uid()).
export const GET = defineRoute(
  { auth: "optional", query: recommendationQuerySchema },
  async ({ params, query }) => {
    const supabase = await createRouteHandlerClient();
    const gameId = await resolveGameId(supabase, params.slug);
    if (!gameId) throw notFound("Game not found");

    const recommendations = await getRecommendationsForGame(
      asRecommendationClient(supabase),
      gameId,
      { limit: query.limit, locale: query.locale }
    );

    return NextResponse.json({
      recommendations,
      sourceGameId: gameId,
      generatedAt: new Date().toISOString(),
    });
  }
);
