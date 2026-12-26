import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { adminAchievementFormSchema } from "@/lib/validations/admin-achievement-form";
import {
  countAchievementUsage,
  deleteAdminAchievement,
  findAchievementKey,
  getAdminAchievement,
  updateAdminAchievement,
} from "@/lib/services/admin-achievements/achievementCatalog";

/**
 * GET /api/admin/achievements/[id] — Fetch a single achievement by UUID
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const achievement = await getAdminAchievement(supabase, params.id);
  if (!achievement) throw notFound("Achievement not found");
  return NextResponse.json({ achievement });
});

/**
 * PUT /api/admin/achievements/[id] — Update an existing achievement
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminAchievementFormSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminAchievement(supabase, params.id, body);
    if (result.status === "not_found") throw notFound("Achievement not found");
    if (result.status === "conflict") throw conflict("Achievement key already exists");
    return NextResponse.json({ achievement: result.achievement });
  }
);

/**
 * DELETE /api/admin/achievements/[id] — Delete an achievement
 * Supports ?force=true to bypass usage check
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const { id } = params;
  const force = new URL(request.url).searchParams.get("force") === "true";
  const supabase = await createRouteHandlerClient();

  const key = await findAchievementKey(supabase, id, "Error fetching achievement for deletion");
  if (!key) throw notFound("Achievement not found");

  if (!force) {
    const usageCount = await countAchievementUsage(supabase, key, id);
    if (usageCount > 0) throw conflict("Achievement in use", { usageCount });
  }

  await deleteAdminAchievement(supabase, id);
  return NextResponse.json({ success: true });
});
