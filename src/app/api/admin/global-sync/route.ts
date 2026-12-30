import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { listGlobalSyncEntries } from "@/lib/services/global-sync/listEntries";

/**
 * GET /api/admin/global-sync?page=1&limit=50&search=&filter=pending|done|to_<step>|synced|unsynced
 * Returns paginated igdb_global_sync entries.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = request.nextUrl;
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
  const limit = Math.min(200, Math.max(1, parseInt(searchParams.get("limit") || "100", 10) || 100));

  const entries = await listGlobalSyncEntries(getSupabaseAdmin(), {
    page,
    limit,
    search: searchParams.get("search")?.trim() || "",
    filter: searchParams.get("filter") || "all",
  });
  if (!entries) {
    return NextResponse.json({ error: "Failed to fetch entries" }, { status: 500 });
  }
  return NextResponse.json(entries);
});
