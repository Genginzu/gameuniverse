import { z } from "zod";
import { isCharacterBulkField } from "@/lib/services/admin-bulk-import/characterFieldGaps";
import { createCharacterFieldSyncStream } from "@/lib/services/admin-bulk-import/characterFieldSyncStream";
import { SSE_HEADERS } from "@/lib/services/admin-bulk-import/sseStream";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";

const bulkSyncSchema = z.object({
  field: z.string().optional(),
  all: z.unknown().optional(),
  gameIds: z.array(z.custom<{ id: string; igdbId: number }>()).optional(),
});

/**
 * POST /api/admin/bulk-import-characters/sync
 * Two modes:
 * - Normal: { gameIds: [...], field } syncs the provided characters
 * - All:    { all: true, field } fetches and syncs every character missing the field
 */
export const POST = defineRoute({ auth: "admin", body: bulkSyncSchema }, async ({ body }) => {
  const allMode = body.all === true;
  const characterIds = allMode ? null : (body.gameIds ?? null);

  if (!allMode && (!characterIds || characterIds.length === 0)) {
    throw validationError(undefined, "gameIds array is required");
  }
  if (allMode && !isCharacterBulkField(body.field)) {
    throw validationError(undefined, "field is required for all mode");
  }

  const stream = createCharacterFieldSyncStream(
    { field: body.field, characterIds },
    createRouteHandlerClient
  );
  return new Response(stream, { headers: SSE_HEADERS });
});
