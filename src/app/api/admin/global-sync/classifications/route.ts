import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncClassificationsBatch } from "@/lib/services/global-sync/classificationsPhase";

export const POST = defineRoute({ auth: "admin" }, async () =>
  phaseResponse(await syncClassificationsBatch(getSupabaseAdmin()))
);
