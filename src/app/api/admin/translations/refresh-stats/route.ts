import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute } from "@/lib/api/route";
import { refreshTranslationStats } from "@/lib/services/translationEntityService";
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/translations/refresh-stats
 * Triggers a refresh of the translation_stats_cache table.
 */
export const POST = defineRoute({ auth: "admin" }, async () => {
  const error = await refreshTranslationStats(getSupabaseAdmin());

  if (error) {
    logger.error("Error refreshing translation stats", { error });
    return NextResponse.json({ error: "Failed to refresh stats" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
});
