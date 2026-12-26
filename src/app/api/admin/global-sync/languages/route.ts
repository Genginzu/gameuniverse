import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncLanguagesBatch } from "@/lib/services/global-sync/languagesPhase";

export const POST = defineRoute({ auth: "admin" }, async () =>
  phaseResponse(await syncLanguagesBatch(getSupabaseAdmin()))
);
