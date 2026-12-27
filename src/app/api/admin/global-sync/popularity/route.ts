import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { withJobLock } from "@/lib/api/withJobLock";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncPopularityBatch } from "@/lib/services/global-sync/scorePhases";

export const POST = defineRoute({ auth: "admin" }, async () =>
  withJobLock("global-sync:popularity", async () =>
    phaseResponse(await syncPopularityBatch(getSupabaseAdmin()))
  )
);
