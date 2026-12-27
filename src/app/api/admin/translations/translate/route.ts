import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { translateBodySchema } from "@/lib/validations/admin-translation";
import { TRANSLATION_TIMEOUT_MESSAGE } from "@/lib/services/aiTranslateService";
import { getTranslationModel } from "@/lib/services/translationAiSettingsService";
import { refreshTranslationStats, translateEntity } from "@/lib/services/translationEntityService";
import { logger } from "@/lib/logger";

/** One AI call (up to TRANSLATION_TIMEOUT_MS) plus the database round trips. */
export const maxDuration = 90;

function aiErrorResponse(error: unknown): NextResponse | null {
  if (error instanceof Error && error.message.includes("timed out")) {
    logger.error("Error in admin translations translate POST", { error });
    return NextResponse.json({ error: TRANSLATION_TIMEOUT_MESSAGE }, { status: 504 });
  }
  if (error instanceof Error && error.message.includes("AI Gateway")) {
    logger.error("Error in admin translations translate POST", { error });
    return NextResponse.json({ error: error.message }, { status: 502 });
  }
  return null;
}

/**
 * POST /api/admin/translations/translate - Translate a single entity to a target language
 */
export const POST = defineRoute(
  { auth: "admin", rateLimit: "adminTranslate", body: translateBodySchema },
  async ({ body }) => {
    const { entityType, entityId, targetLang, saveToDb } = body;

    try {
      const supabase = await createRouteHandlerClient();
      const result = await translateEntity(supabase, {
        entityType,
        entityId,
        targetLang,
        saveToDb,
        resolveModel: getTranslationModel,
      });
      if (result.status === "not_found") throw notFound("Entity not found");
      if (result.status === "no_source") {
        throw validationError(undefined, "No source translation available");
      }

      if (saveToDb) {
        // Refresh stats cache before responding so SWR reads fresh data.
        const refreshError = await refreshTranslationStats(getSupabaseAdmin());
        if (refreshError) {
          logger.error("Stats refresh failed", { error: refreshError });
        }
      }

      return NextResponse.json({
        entityId,
        translatedFields: result.translatedFields,
        saved: saveToDb,
      });
    } catch (error) {
      const response = aiErrorResponse(error);
      if (response) return response;
      throw error;
    }
  }
);
