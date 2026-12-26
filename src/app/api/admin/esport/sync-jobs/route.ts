/**
 * GET /api/admin/esport/sync-jobs
 *
 * Lists recent PandaScore sync jobs for admin polling. Returns the
 * latest 10 by default, ordered by creation time desc. The admin UI
 * polls this endpoint via SWR while a job is pending/running so it
 * can show progress (cursor + counts).
 */

import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { listSyncJobs } from "@/lib/services/esport/adminSyncJobs";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10))
  );

  const jobs = await listSyncJobs(getSupabaseAdmin(), limit);
  if (!jobs) {
    return NextResponse.json({ error: "Failed to list sync jobs" }, { status: 500 });
  }
  return NextResponse.json({ jobs });
});
