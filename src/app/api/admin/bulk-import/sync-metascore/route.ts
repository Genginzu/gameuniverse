import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import {
  type MetascoreSyncGame,
  createMetascoreSyncStream,
} from "@/lib/services/admin-bulk-import/metascoreSyncStream";
import { MAX_SYNC_IDS, SSE_HEADERS } from "@/lib/services/admin-bulk-import/sseStream";
import { defineRoute } from "@/lib/api/route";
import { withJobLock } from "@/lib/api/withJobLock";

export const maxDuration = 300;

const syncMetascoreSchema = z.object({
  games: z.array(z.custom<MetascoreSyncGame>()).min(1).max(MAX_SYNC_IDS),
});

/**
 * POST /api/admin/bulk-import/sync-metascore
 * Dedicated metascore sync: uses IGDB aggregated_rating only.
 * Streams progress via SSE with a rate-limited worker pool.
 *
 * Body: { games: Array<{ id: string; igdbId: number; slug: string }> } (max 200)
 */
export const POST = defineRoute(
  { auth: "admin", rateLimit: "adminBulkSync", body: syncMetascoreSchema },
  async ({ body, request }) =>
    withJobLock("bulk-import:games-metascore", async () => {
      const stream = createMetascoreSyncStream(
        body.games,
        createRouteHandlerClient,
        request.signal
      );
      return new Response(stream, { headers: SSE_HEADERS });
    })
);
