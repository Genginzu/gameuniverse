import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute } from "@/lib/api/route";
import { createAdminSpecies, listAdminSpecies } from "@/lib/services/adminSpeciesService";
import { speciesQuerySchema, adminSpeciesFormSchema } from "@/lib/validations/admin-species-form";

/**
 * GET /api/admin/species - List species with pagination, search, sort, and character count
 */
export const GET = defineRoute({ auth: "admin", query: speciesQuerySchema }, async ({ query }) => {
  const { page, limit } = query;
  const supabase = await createRouteHandlerClient();
  const result = await listAdminSpecies(supabase, query);
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

  const { species, totalCount } = result;
  const totalPages = Math.ceil(totalCount / limit);

  return NextResponse.json({
    species,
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
 * POST /api/admin/species - Create a new species with translations
 */
export const POST = defineRoute(
  { auth: "admin", body: adminSpeciesFormSchema },
  async ({ body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await createAdminSpecies(supabase, body);
    if (result.status === "conflict") throw conflict("A species with this slug already exists");
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ species: result.species }, { status: 201 });
  }
);
