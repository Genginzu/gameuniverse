import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { adminDescriptorFormSchema } from "@/lib/validations/admin-descriptor-form";
import {
  countDescriptorGames,
  deleteAdminDescriptor,
  descriptorExists,
  getAdminDescriptor,
  updateAdminDescriptor,
} from "@/lib/services/admin-age-classifications/descriptors";

/**
 * GET /api/admin/age-classifications/[id]/descriptors/[descriptorId]
 * Get a single content descriptor with translations and game count
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const descriptor = await getAdminDescriptor(supabase, params.id, params.descriptorId);
  if (!descriptor) throw notFound("Content descriptor not found");
  return NextResponse.json({ descriptor });
});

/**
 * PUT /api/admin/age-classifications/[id]/descriptors/[descriptorId]
 * Update a content descriptor and upsert its translations
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminDescriptorFormSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminDescriptor(supabase, params.id, params.descriptorId, body);
    if (result.status === "not_found") throw notFound("Content descriptor not found");
    if (result.status === "conflict") {
      throw conflict("A content descriptor with this code already exists in this system");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ descriptor: result.descriptor });
  }
);

/**
 * DELETE /api/admin/age-classifications/[id]/descriptors/[descriptorId]
 * Delete a content descriptor (only if not associated with games)
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id, descriptorId } = params;
  const supabase = await createRouteHandlerClient();
  if (!(await descriptorExists(supabase, id, descriptorId))) {
    throw notFound("Content descriptor not found");
  }

  const usageCount = await countDescriptorGames(supabase, descriptorId);
  if (usageCount > 0) {
    throw conflict("Content descriptor is in use", { type: "IN_USE", usageCount });
  }

  const failure = await deleteAdminDescriptor(supabase, descriptorId);
  if (failure) return NextResponse.json({ error: failure.message }, { status: 500 });
  return NextResponse.json({ success: true });
});
