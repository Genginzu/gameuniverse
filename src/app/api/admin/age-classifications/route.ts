import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute } from "@/lib/api/route";
import {
  adminRatingSystemFormSchema,
  ratingSystemQuerySchema,
} from "@/lib/validations/admin-rating-system-form";
import {
  createAdminRatingSystem,
  listAdminRatingSystems,
} from "@/lib/services/admin-age-classifications/ratingSystems";

/**
 * GET /api/admin/age-classifications - List rating systems with pagination, search, and sort
 */
export const GET = defineRoute(
  { auth: "admin", query: ratingSystemQuerySchema },
  async ({ query }) => {
    const { page, limit } = query;
    const supabase = await createRouteHandlerClient();
    const result = await listAdminRatingSystems(supabase, query);
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }

    const { ratingSystems, totalCount } = result;
    const totalPages = Math.ceil(totalCount / limit);
    return NextResponse.json({
      ratingSystems,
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

/**
 * POST /api/admin/age-classifications - Create a new rating system
 */
export const POST = defineRoute(
  { auth: "admin", body: adminRatingSystemFormSchema },
  async ({ body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await createAdminRatingSystem(supabase, body);
    if (result.status === "conflict") {
      throw conflict("A rating system with this code already exists");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ ratingSystem: result.ratingSystem }, { status: 201 });
  }
);
