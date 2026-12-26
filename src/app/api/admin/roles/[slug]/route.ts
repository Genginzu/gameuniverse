import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import {
  deleteAdminRole,
  getAdminRole,
  updateAdminRoleTranslations,
} from "@/lib/services/adminRoleDetailService";
import { roleTranslationSchema } from "@/lib/validations/admin-role-form";

const updateRoleSchema = z.object({
  translations: z.array(roleTranslationSchema).min(1, "Au moins une traduction est requise"),
});

/**
 * GET /api/admin/roles/[slug]
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const role = await getAdminRole(supabase, params.slug);
  if (!role) throw notFound("Role not found");
  return NextResponse.json({ role });
});

/**
 * PUT /api/admin/roles/[slug] - Update role translations (slug is immutable)
 */
export const PUT = defineRoute(
  { auth: "admin", body: updateRoleSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminRoleTranslations(supabase, params.slug, body.translations);
    if (result.status === "not_found") throw notFound("Role not found");
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ role: result.role });
  }
);

/**
 * DELETE /api/admin/roles/[slug] - Delete a role
 * Supports ?force=true to delete even if the role is used by characters
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const force = new URL(request.url).searchParams.get("force") === "true";
  const supabase = await createRouteHandlerClient();
  const result = await deleteAdminRole(supabase, params.slug, force);

  if (result.status === "not_found") throw notFound("Role not found");
  if (result.status === "in_use") {
    throw conflict("Role is in use", {
      type: "IN_USE",
      usageCount: result.usageCount,
      message: `This role is used by ${result.usageCount} character(s). Use ?force=true to delete anyway.`,
    });
  }
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ success: true });
});
