import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";
import { getGameDetail } from "@/lib/services/game-detail/getGameDetail";

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { searchParams } = new URL(request.url);
    const locale = searchParams.get("locale") || "fr";
    const { slug: gameSlug } = await params;

    if (!gameSlug) {
      return NextResponse.json({ error: "Game slug is required" }, { status: 400 });
    }

    const supabase = await createRouteHandlerClient();
    const result = await getGameDetail(supabase, gameSlug, locale);

    if (result.status === "not_found") {
      return NextResponse.json({ error: "Game not found" }, { status: 404 });
    }
    if (result.status === "error") {
      return NextResponse.json({ error: "Failed to fetch game details" }, { status: 500 });
    }

    return NextResponse.json(result.game);
  } catch (error) {
    logger.error("Error in game details API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
