import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import {
  deleteAdminSpecies,
  getAdminSpecies,
  updateAdminSpecies,
} from "@/lib/services/adminSpeciesDetailService";
import { adminSpeciesFormSchema } from "@/lib/validations/admin-species-form";

/**
 * GET /api/admin/species/[id] - Get a single species with all translations and character count
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const species = await getAdminSpecies(supabase, params.id);
  if (!species) throw notFound("Species not found");
  return NextResponse.json({ species });
});

/**
 * PUT /api/admin/species/[id] - Update species slug and translations
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminSpeciesFormSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminSpecies(supabase, params.id, body);
    if (result.status === "not_found") throw notFound("Species not found");
    if (result.status === "conflict") throw conflict("A species with this slug already exists");
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ species: result.species });
  }
);

/**
 * DELETE /api/admin/species/[id] - Delete a species
 * Characters FK is ON DELETE SET NULL so no manual cleanup needed.
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const result = await deleteAdminSpecies(supabase, params.id);
  if (result.status === "not_found") throw notFound("Species not found");
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ success: true, characterCount: result.characterCount });
});
