import { NextResponse } from "next/server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";
import { getGameDetail } from "@/lib/services/game-detail/getGameDetail";

async function readGameDetail(slug: string, locale: string) {
  try {
    const supabase = await createRouteHandlerClient();
    return await getGameDetail(supabase, slug, locale);
  } catch (error) {
    logger.error("Error in game details API", { error });
    return { status: "crashed" as const };
  }
}

/** GET /api/games/[slug]?locale= — public game detail, also read in-process by the ISR page. */
export const GET = defineRoute({ auth: "none" }, async ({ request, params }) => {
  if (!params.slug) throw validationError(undefined, "Game slug is required");

  const locale = new URL(request.url).searchParams.get("locale") || "fr";
  const result = await readGameDetail(params.slug, locale);

  if (result.status === "not_found") throw notFound("Game not found");
  if (result.status === "error") {
    return NextResponse.json({ error: "Failed to fetch game details" }, { status: 500 });
  }
  if (result.status === "crashed") {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  return NextResponse.json(result.game);
});
