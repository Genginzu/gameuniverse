import { z } from "zod";
import { isCharacterBulkField } from "@/lib/services/admin-bulk-import/characterFieldGaps";
import { createCharacterFieldSyncStream } from "@/lib/services/admin-bulk-import/characterFieldSyncStream";
import { MAX_SYNC_IDS, SSE_HEADERS } from "@/lib/services/admin-bulk-import/sseStream";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, validationError } from "@/lib/api/route";
import { withJobLock } from "@/lib/api/withJobLock";

export const maxDuration = 300;

const bulkSyncSchema = z.object({
  field: z.string().optional(),
  all: z.unknown().optional(),
  cursor: z.string().uuid().nullish(),
  gameIds: z
    .array(z.object({ id: z.string(), igdbId: z.number().int() }))
    .max(MAX_SYNC_IDS)
    .optional(),
});

/**
 * POST /api/admin/bulk-import-characters/sync
 * Two modes:
 * - Normal: { gameIds: [...], field } syncs the provided characters (max 200)
 * - All:    { all: true, field, cursor? } syncs characters missing the field,
 *   one time-bounded chunk per request; `done` carries `nextCursor`.
 * `field` must be a character bulk field in both modes.
 */
export const POST = defineRoute(
  { auth: "admin", rateLimit: "adminBulkSync", body: bulkSyncSchema },
  async ({ body, request }) => {
    const allMode = body.all === true;
    const characterIds = allMode ? null : (body.gameIds ?? null);
    const field = body.field;

    if (!isCharacterBulkField(field)) {
      throw validationError(undefined, "A valid character bulk import field is required");
    }
    if (!allMode && (!characterIds || characterIds.length === 0)) {
      throw validationError(undefined, "gameIds array is required");
    }

    return withJobLock("bulk-import:characters", async () => {
      const stream = createCharacterFieldSyncStream(
        { field, characterIds, cursor: allMode ? (body.cursor ?? null) : null },
        getSupabaseAdmin(),
        request.signal
      );
      return new Response(stream, { headers: SSE_HEADERS });
    });
  }
);
