import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, notFound } from "@/lib/api/route";
import { saveTranslationBodySchema } from "@/lib/validations/admin-translation";
import { upsertTranslation } from "@/lib/services/translationService";
import {
  refreshTranslationStats,
  translationEntityExists,
} from "@/lib/services/translationEntityService";
import { logger } from "@/lib/logger";

/**
 * PUT /api/admin/translations/save - Save a manually edited translation
 */
export const PUT = defineRoute(
  { auth: "admin", body: saveTranslationBodySchema },
  async ({ body }) => {
    const { entityType, entityId, targetLang, translations } = body;
    const supabase = await createRouteHandlerClient();

    if (!(await translationEntityExists(supabase, entityType, entityId))) {
      throw notFound("Entity not found");
    }

    await upsertTranslation({
      supabase,
      entityType,
      entityId,
      targetLang,
      fields: translations,
    });

    // Refresh stats cache before responding so SWR reads fresh data.
    const refreshError = await refreshTranslationStats(getSupabaseAdmin());
    if (refreshError) {
      logger.error("Stats refresh failed", { error: refreshError });
    }

    return NextResponse.json({ success: true });
  }
);
