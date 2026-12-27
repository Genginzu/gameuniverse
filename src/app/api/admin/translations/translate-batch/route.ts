import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { translateBatchBodySchema } from "@/lib/validations/admin-translation";
import { getTranslationModel } from "@/lib/services/translationAiSettingsService";
import {
  type BatchTranslationLine,
  translateBatchEntity,
} from "@/lib/services/translationEntityService";

/** Up to 20 entities, 3 at a time (~10 s each with DeepSeek): ~70 s typical. */
export const maxDuration = 300;

const CONCURRENCY = 3;
/** No entity starts after this, so the stream always ends before maxDuration. */
const TIME_BUDGET_MS = 200_000;
const SKIPPED_ERROR = "Skipped: batch time budget exceeded";

/**
 * POST /api/admin/translations/translate-batch
 * Translates up to 20 entities with a small worker pool, streaming progress as
 * NDJSON: one `{ entityId, status, translatedFields? | error? }` line per
 * entity. Already complete translations are skipped without an AI call. The
 * stats cache is not refreshed here: the client refreshes it once per run.
 */
export const POST = defineRoute(
  { auth: "admin", rateLimit: "adminTranslate", body: translateBatchBodySchema },
  async ({ request, body }) => {
    const { entityType, entityIds, targetLang } = body;
    const supabase = await createRouteHandlerClient();
    // Read once: a model change mid-batch applies to the next batch.
    const model = await getTranslationModel();
    const encoder = new TextEncoder();
    const deadline = Date.now() + TIME_BUDGET_MS;

    const stream = new ReadableStream({
      async start(controller) {
        const write = (line: BatchTranslationLine) => {
          if (request.signal.aborted) return;
          try {
            controller.enqueue(encoder.encode(JSON.stringify(line) + "\n"));
          } catch {
            // Stream cancelled by the client
          }
        };
        const queue = [...entityIds];
        const worker = async () => {
          for (let entityId = queue.shift(); entityId; entityId = queue.shift()) {
            if (request.signal.aborted) return;
            if (Date.now() >= deadline) {
              write({ entityId, status: "error", error: SKIPPED_ERROR });
              continue;
            }
            write(
              await translateBatchEntity(supabase, { entityType, entityId, targetLang, model })
            );
          }
        };
        await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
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
