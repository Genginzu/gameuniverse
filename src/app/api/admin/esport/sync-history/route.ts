import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getSyncHistory } from "@/lib/services/esport/adminSyncJobs";

/**
 * GET /api/admin/esport/sync-history?page=1&limit=20
 *
 * Unified history of every PandaScore sync run, regardless of whether
 * it was an incremental run (cron 5min or admin manual button, stored
 * in `pandascore_sync_logs`) or a full sync job (admin "Sync complète",
 * stored in `pandascore_sync_jobs`).
 *
 * Both tables are queried, normalised into a single shape by
 * src/lib/pandascore/sync-history.ts and merged by start date, then
 * paginated. The admin UI uses this endpoint exclusively.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = request.nextUrl;
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(100, parseInt(searchParams.get("limit") || "20", 10));

  return NextResponse.json(await getSyncHistory(getSupabaseAdmin(), page, limit));
});
