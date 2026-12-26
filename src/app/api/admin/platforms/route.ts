import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute } from "@/lib/api/route";
import { createAdminPlatform, listAdminPlatforms } from "@/lib/services/adminPlatformService";
import {
  platformQuerySchema,
  adminPlatformFormSchema,
} from "@/lib/validations/admin-platform-form";

/**
 * GET /api/admin/platforms - List platforms with pagination, search, sort, and game count
 */
export const GET = defineRoute({ auth: "admin", query: platformQuerySchema }, async ({ query }) => {
  const { page, limit } = query;
  const supabase = await createRouteHandlerClient();
  const result = await listAdminPlatforms(supabase, query);
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

  const { platforms, totalCount } = result;
  const totalPages = Math.ceil(totalCount / limit);

  return NextResponse.json({
    platforms,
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

/**
 * POST /api/admin/platforms - Create a new platform with translations
 */
export const POST = defineRoute(
  { auth: "admin", body: adminPlatformFormSchema },
  async ({ body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await createAdminPlatform(supabase, body);
    if (result.status === "conflict") throw conflict("A platform with this slug already exists");
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ platform: result.platform }, { status: 201 });
  }
);
