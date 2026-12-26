import { NextResponse } from "next/server";

import { defineRoute, notFound } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getCharacterFavoriteCount } from "@/lib/services/character-catalog/characterFavoriteStatus";
import { createRouteHandlerClient } from "@/lib/supabase-server";

// GET /api/characters/[slug]/favorite/count — Compteur public de favoris
export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  let count: number | null;
  try {
    const supabase = await createRouteHandlerClient();
    count = await getCharacterFavoriteCount(supabase, params.slug);
  } catch (error) {
    logger.error("Error in favorite count GET API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  if (count === null) throw notFound("Character not found");
  return NextResponse.json({ count });
});
