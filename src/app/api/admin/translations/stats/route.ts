import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { readTranslationStats } from "@/lib/services/translationEntityService";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/translations/stats
 * Reads pre-computed stats from translation_stats_cache table.
 */
export const GET = defineRoute({ auth: "admin" }, async () => {
  const supabase = await createRouteHandlerClient();
  const { stats, error } = await readTranslationStats(supabase);

  if (error) {
    logger.error("Error reading translation stats cache", { error });
    return NextResponse.json({ error: "Failed to read stats" }, { status: 500 });
  }

  return NextResponse.json(
    { stats },
    {
      headers: { "Cache-Control": "no-store, max-age=0" },
    }
  );
});
