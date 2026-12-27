import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { withJobLock } from "@/lib/api/withJobLock";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncColorsBatch } from "@/lib/services/global-sync/colorsPhase";

/**
 * POST /api/admin/global-sync/colors
 * Extracts colors from cover images. 5 in parallel (no IGDB rate limit).
 */
export const POST = defineRoute({ auth: "admin" }, async () =>
  withJobLock("global-sync:colors", async () =>
    phaseResponse(await syncColorsBatch(getSupabaseAdmin()))
  )
);
