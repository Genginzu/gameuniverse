import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { withJobLock } from "@/lib/api/withJobLock";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncEnrichBatch } from "@/lib/services/global-sync/enrichPhase";

/**
 * POST /api/admin/global-sync/enrich
 * Phase 2: Enriches synced games with IGDB data (no color extraction).
 * Screenshots, artworks, age ratings, versions, languages, playtime, videos, similar games.
 */
export const POST = defineRoute({ auth: "admin" }, async () =>
  withJobLock("global-sync:enrich", async () =>
    phaseResponse(await syncEnrichBatch(getSupabaseAdmin()))
  )
);
