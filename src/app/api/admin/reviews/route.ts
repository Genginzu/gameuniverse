import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listAdminReviews } from "@/lib/services/adminReviewListService";
import { adminReviewQuerySchema } from "@/lib/validations/admin-review-query";

/**
 * GET /api/admin/reviews — Paginated list with search and sort
 */
export const GET = defineRoute(
  { auth: "admin", query: adminReviewQuerySchema },
  async ({ query }) => {
    const { page, limit } = query;
    const supabase = await createRouteHandlerClient();
    const result = await listAdminReviews(supabase, query);
    if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

    const { reviews, totalCount } = result;
    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      reviews,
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
