import { z } from "zod";
import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { withJobLock } from "@/lib/api/withJobLock";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncMetascoreBatch } from "@/lib/services/global-sync/metascorePhase";

const metascoreBatchSchema = z.object({
  /** Games Metacritic could not answer for during the current run. */
  skipIgdbIds: z.array(z.number().int().positive()).max(10000).optional(),
});

/**
 * POST /api/admin/global-sync/metascore   Body: { skipIgdbIds? }
 * Fetches metascore from Metacritic only, for a small batch processed
 * sequentially (Metacritic rate limit).
 */
export const POST = defineRoute({ auth: "admin", body: metascoreBatchSchema }, async ({ body }) =>
  withJobLock("global-sync:metascore", async () =>
    phaseResponse(await syncMetascoreBatch(getSupabaseAdmin(), body.skipIgdbIds ?? []))
  )
);
