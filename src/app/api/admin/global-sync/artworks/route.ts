import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { withJobLock } from "@/lib/api/withJobLock";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncArtworksBatch } from "@/lib/services/global-sync/mediaPhases";

export const POST = defineRoute({ auth: "admin" }, async () =>
  withJobLock("global-sync:artworks", async () =>
    phaseResponse(await syncArtworksBatch(getSupabaseAdmin()))
  )
);
