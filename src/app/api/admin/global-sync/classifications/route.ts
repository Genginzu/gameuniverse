import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { withJobLock } from "@/lib/api/withJobLock";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncClassificationsBatch } from "@/lib/services/global-sync/classificationsPhase";

export const POST = defineRoute({ auth: "admin" }, async () =>
  withJobLock("global-sync:classifications", async () =>
    phaseResponse(await syncClassificationsBatch(getSupabaseAdmin()))
  )
);
