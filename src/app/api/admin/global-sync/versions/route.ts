import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncVersionsBatch } from "@/lib/services/global-sync/mediaPhases";

export const POST = defineRoute({ auth: "admin" }, async () =>
  phaseResponse(await syncVersionsBatch(getSupabaseAdmin()))
);
