import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listAdminCommunities } from "@/lib/services/adminCommunityService";

const DEFAULT_LIMIT = 20;

/**
 * GET /api/admin/communities — Paginated list of communities for moderation.
 * Supports search by name and sort by created_at/name.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10));

  const supabase = await createRouteHandlerClient();
  const result = await listAdminCommunities(supabase, {
    page,
    limit,
    search: searchParams.get("search") ?? undefined,
    sortBy: searchParams.get("sort_by") ?? "created_at",
    sortOrder: searchParams.get("sort_order") === "asc" ? "asc" : "desc",
  });

  if (result.status === "failed") {
    return NextResponse.json({ error: "Failed to fetch communities" }, { status: 500 });
  }
  if (result.status === "table_missing") {
    return NextResponse.json({
      communities: [],
      pagination: {
        currentPage: 1,
        totalPages: 1,
        totalCount: 0,
        limit,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });
  }

  const { communities, totalCount } = result;
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  return NextResponse.json({
    communities,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount,
      limit,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  });
});
