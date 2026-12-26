import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncPlaytimeBatch } from "@/lib/services/global-sync/scorePhases";

export const POST = defineRoute({ auth: "admin" }, async () =>
  phaseResponse(await syncPlaytimeBatch(getSupabaseAdmin()))
);
