import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute } from "@/lib/api/route";
import { COACH_PAGE_SIZE, listAdminCoaches } from "@/lib/services/adminCoachingService";

/**
 * GET /api/admin/coaching — List all coaches with stats.
 * coach_profiles has no admin RLS policy, so the admin check runs first and
 * the query uses the service-role client (issue #385).
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const status = request.nextUrl.searchParams.get("status");
  const page = parseInt(request.nextUrl.searchParams.get("page") || "1");

  const result = await listAdminCoaches(getSupabaseAdmin(), status, page);
  if (!result) return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  return NextResponse.json({ ...result, page, limit: COACH_PAGE_SIZE });
});
