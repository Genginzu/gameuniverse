import { createRouteHandlerClient } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute } from "@/lib/api/route";
import { translateBatchBodySchema } from "@/lib/validations/admin-translation";
import { getTranslationModel } from "@/lib/services/translationAiSettingsService";
import {
  refreshTranslationStats,
  translateBatchEntity,
} from "@/lib/services/translationEntityService";
import { logger } from "@/lib/logger";

/** Entities are translated one after another (~10 s each with DeepSeek). */
export const maxDuration = 300;

/**
 * POST /api/admin/translations/translate-batch
 * Translates multiple entities sequentially, streaming progress as NDJSON.
 * Each line is a JSON object with { entityId, status, translatedFields? | error? }.
 */
export const POST = defineRoute(
  { auth: "admin", body: translateBatchBodySchema },
  async ({ request, body }) => {
    const { entityType, entityIds, targetLang } = body;
    const supabase = await createRouteHandlerClient();
    // Read once: a model change mid-batch applies to the next batch.
    const model = await getTranslationModel();
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        for (const entityId of entityIds) {
          if (request.signal.aborted) break;
          const line = await translateBatchEntity(supabase, {
            entityType,
            entityId,
            targetLang,
            model,
          });
          controller.enqueue(encoder.encode(JSON.stringify(line) + "\n"));
        }

        // Refresh stats cache after all entities are processed.
        try {
          await refreshTranslationStats(getSupabaseAdmin());
        } catch (e) {
          logger.error("Stats refresh failed after batch", { error: e });
        }

        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Transfer-Encoding": "chunked",
      },
    });
  }
);
