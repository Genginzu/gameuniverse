import { z } from "zod";
import { isBulkFieldAlias } from "@/lib/services/igdb-fields/registry";
import { createGameFieldSyncStream } from "@/lib/services/admin-bulk-import/gameFieldSyncStream";
import { MAX_SYNC_IDS, SSE_HEADERS } from "@/lib/services/admin-bulk-import/sseStream";
import { createRouteHandlerClient } from "@/lib/supabase-server";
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
 * POST /api/admin/bulk-import/sync
 * Two modes:
 * - Normal: { gameIds: [...], field } syncs the provided games (max 200)
 * - All:    { all: true, field, cursor? } syncs games missing the field, one
 *   time-bounded chunk per request; the `done` event carries `nextCursor`
 *   (null when finished) for the client to request the next chunk.
 */
export const POST = defineRoute(
  { auth: "admin", rateLimit: "adminBulkSync", body: bulkSyncSchema },
  async ({ body, request }) => {
    const allMode = body.all === true;
    const gameIds = allMode ? null : (body.gameIds ?? null);

    if (!allMode && (!gameIds || gameIds.length === 0)) {
      throw validationError(undefined, "gameIds array is required");
    }
    if (allMode && !isBulkFieldAlias(body.field)) {
      throw validationError(undefined, "field is required for all mode");
    }

    return withJobLock("bulk-import:games", async () => {
      const stream = createGameFieldSyncStream(
        { field: body.field, gameIds, cursor: allMode ? (body.cursor ?? null) : null },
        createRouteHandlerClient,
        request.signal
      );
      return new Response(stream, { headers: SSE_HEADERS });
    });
  }
);
