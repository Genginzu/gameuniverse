import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listAdminComments } from "@/lib/services/admin-comments/commentList";
import { adminCommentQuerySchema } from "@/lib/validations/admin-comment-query";

/**
 * GET /api/admin/comments — Paginated list with search and sort
 */
export const GET = defineRoute(
  { auth: "admin", query: adminCommentQuerySchema },
  async ({ query }) => {
    const { page, limit, search, sort_by, sort_order } = query;
    const supabase = await createRouteHandlerClient();
    const result = await listAdminComments(supabase, {
      search,
      sort_by,
      sort_order,
      offset: (page - 1) * limit,
      limit,
    });
    if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

    const { comments, totalCount } = result;
    const totalPages = Math.ceil(totalCount / limit);
    return NextResponse.json({
      comments,
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        limit,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  }
);
