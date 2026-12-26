import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { failureResponse } from "@/lib/api/adminGameResponse";
import { genderQuerySchema, adminGenderFormSchema } from "@/lib/validations/admin-gender-form";
import { createAdminGender, listAdminGenders } from "@/lib/services/admin-genders/listAdminGenders";

/**
 * GET /api/admin/genders - List genders with pagination, search, sort, and character count
 */
export const GET = defineRoute({ auth: "admin", query: genderQuerySchema }, async ({ query }) => {
  const supabase = await createRouteHandlerClient();
  const result = await listAdminGenders(supabase, query);
  if (!result.ok) return failureResponse(result);

  const { genders, totalCount } = result.value;
  const { page, limit } = query;
  const totalPages = Math.ceil(totalCount / limit);

  return NextResponse.json({
    genders,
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
 * POST /api/admin/genders - Create a new gender with translations
 */
export const POST = defineRoute(
  { auth: "admin", body: adminGenderFormSchema },
  async ({ body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await createAdminGender(supabase, body);
    if (!result.ok) return failureResponse(result);
    return NextResponse.json({ gender: result.value }, { status: 201 });
  }
);
