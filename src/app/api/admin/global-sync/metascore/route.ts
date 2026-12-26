import { defineRoute } from "@/lib/api/route";
import { phaseResponse } from "@/lib/api/globalSyncPhaseResponse";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { syncMetascoreBatch } from "@/lib/services/global-sync/metascorePhase";

/**
 * POST /api/admin/global-sync/metascore
 * Fetches metascore for a small batch sequentially (Metacritic rate limit).
 * Fetches metascore from Metacritic only.
 */
export const POST = defineRoute({ auth: "admin" }, async () =>
  phaseResponse(await syncMetascoreBatch(getSupabaseAdmin()))
);
