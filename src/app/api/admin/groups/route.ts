import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listAdminGroups } from "@/lib/services/adminGroupService";

const DEFAULT_LIMIT = 20;

function paginationOf(page: number, limit: number, totalCount: number) {
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  return {
    currentPage: page,
    totalPages,
    totalCount,
    limit,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
}

/**
 * GET /api/admin/groups — Paginated list of groups for moderation.
 * Supports search by name and sort by created_at/name.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10));

  const supabase = await createRouteHandlerClient();
  const result = await listAdminGroups(supabase, {
    page,
    limit,
    search: searchParams.get("search") ?? undefined,
    sortBy: searchParams.get("sort_by") ?? "created_at",
    sortOrder: searchParams.get("sort_order") === "asc" ? "asc" : "desc",
  });

  if (result.status === "missing_table") {
    return NextResponse.json({ groups: [], pagination: paginationOf(1, limit, 0) });
  }
  if (result.status === "failed") {
    return NextResponse.json({ error: "Failed to fetch groups" }, { status: 500 });
  }

  return NextResponse.json({
    groups: result.groups,
    pagination: paginationOf(page, limit, result.totalCount),
  });
});
