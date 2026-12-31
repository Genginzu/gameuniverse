import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import {
  deleteAdminPlatform,
  getAdminPlatform,
  updateAdminPlatform,
} from "@/lib/services/adminPlatformDetailService";
import { adminPlatformUpdateSchema } from "@/lib/validations/admin-platform-form";

/**
 * GET /api/admin/platforms/[slug] - Get a single platform with translations and game count
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const platform = await getAdminPlatform(supabase, params.slug);
  if (!platform) throw notFound("Platform not found");
  return NextResponse.json({ platform });
});

/**
 * PUT /api/admin/platforms/[slug] - Update platform slug, icon, and translations
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminPlatformUpdateSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminPlatform(supabase, params.slug, body);
    if (result.status === "not_found") throw notFound("Platform not found");
    if (result.status === "conflict") throw conflict("A platform with this slug already exists");
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ platform: result.platform });
  }
);

/**
 * DELETE /api/admin/platforms/[slug] - Delete a platform (translations and game links cascade)
 * Supports ?force=true to delete even if the platform is used by games
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const force = new URL(request.url).searchParams.get("force") === "true";
  const supabase = await createRouteHandlerClient();
  const result = await deleteAdminPlatform(supabase, params.slug, force);

  if (result.status === "not_found") throw notFound("Platform not found");
  if (result.status === "in_use") {
    throw conflict("Platform is in use", {
      type: "IN_USE",
      usageCount: result.usageCount,
      message: `This platform is used by ${result.usageCount} game(s). Use ?force=true to delete anyway.`,
    });
  }
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ success: true });
});
