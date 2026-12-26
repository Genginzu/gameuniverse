import { z } from "zod";
import { isBulkFieldAlias } from "@/lib/services/igdb-fields/registry";
import { createGameFieldSyncStream } from "@/lib/services/admin-bulk-import/gameFieldSyncStream";
import { SSE_HEADERS } from "@/lib/services/admin-bulk-import/sseStream";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";

const bulkSyncSchema = z.object({
  field: z.string().optional(),
  all: z.unknown().optional(),
  gameIds: z.array(z.custom<{ id: string; igdbId: number }>()).optional(),
});

/**
 * POST /api/admin/bulk-import/sync
 * Two modes:
 * - Normal: { gameIds: [...], field } syncs the provided games
 * - All:    { all: true, field } fetches and syncs every game missing the field
 */
export const POST = defineRoute({ auth: "admin", body: bulkSyncSchema }, async ({ body }) => {
  const allMode = body.all === true;
  const gameIds = allMode ? null : (body.gameIds ?? null);

  if (!allMode && (!gameIds || gameIds.length === 0)) {
    throw validationError(undefined, "gameIds array is required");
  }
  if (allMode && !isBulkFieldAlias(body.field)) {
    throw validationError(undefined, "field is required for all mode");
  }

  const stream = createGameFieldSyncStream(
    { field: body.field, gameIds },
    createRouteHandlerClient
  );
  return new Response(stream, { headers: SSE_HEADERS });
});
