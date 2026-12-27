import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { withJobLock } from "@/lib/api/withJobLock";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncLanguagesBatch } from "@/lib/services/global-sync/languagesPhase";

export const POST = defineRoute({ auth: "admin" }, async () =>
  withJobLock("global-sync:languages", async () =>
    phaseResponse(await syncLanguagesBatch(getSupabaseAdmin()))
  )
);
