import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { failureResponse } from "@/lib/api/adminGameResponse";
import { genreQuerySchema, adminGenreFormSchema } from "@/lib/validations/admin-genre-form";
import { createAdminGenre, listAdminGenres } from "@/lib/services/admin-genres/listAdminGenres";

/**
 * GET /api/admin/genres - List genres with pagination, search, sort, and game count
 */
export const GET = defineRoute({ auth: "admin", query: genreQuerySchema }, async ({ query }) => {
  const supabase = await createRouteHandlerClient();
  const result = await listAdminGenres(supabase, query);
  if (!result.ok) return failureResponse(result);

  const { genres, totalCount } = result.value;
  const { page, limit } = query;
  const totalPages = Math.ceil(totalCount / limit);

  return NextResponse.json({
    genres,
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
 * POST /api/admin/genres - Create a new genre with translations
 */
export const POST = defineRoute({ auth: "admin", body: adminGenreFormSchema }, async ({ body }) => {
  const supabase = await createRouteHandlerClient();
  const result = await createAdminGenre(supabase, body);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ genre: result.value }, { status: 201 });
});
