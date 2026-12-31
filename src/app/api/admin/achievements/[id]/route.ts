import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { adminAchievementFormSchema } from "@/lib/validations/admin-achievement-form";
import {
  countAchievementUsage,
  deleteAdminAchievement,
  findAchievementRef,
  getAdminAchievement,
  updateAdminAchievement,
} from "@/lib/services/admin-achievements/achievementCatalog";
import { removeAchievementFromPlayers } from "@/lib/services/admin-achievements/achievementRemoval";

// achievement_catalog only has a public SELECT policy: writes need the service role.

/**
 * GET /api/admin/achievements/[id] — Fetch a single achievement by UUID
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const achievement = await getAdminAchievement(getSupabaseAdmin(), params.id);
  if (!achievement) throw notFound("Achievement not found");
  return NextResponse.json({ achievement });
});

/**
 * PUT /api/admin/achievements/[id] — Update an existing achievement
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminAchievementFormSchema },
  async ({ params, body }) => {
    const result = await updateAdminAchievement(getSupabaseAdmin(), params.id, body);
    if (result.status === "not_found") throw notFound("Achievement not found");
    if (result.status === "conflict") throw conflict("Achievement key already exists");
    return NextResponse.json({ achievement: result.achievement });
  }
);

/**
 * DELETE /api/admin/achievements/[id] — Delete an achievement
 * Supports ?force=true to delete it anyway: players lose it and its XP.
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const { id } = params;
  const force = new URL(request.url).searchParams.get("force") === "true";
  const supabase = getSupabaseAdmin();

  const achievement = await findAchievementRef(
    supabase,
    id,
    "Error fetching achievement for deletion"
  );
  if (!achievement) throw notFound("Achievement not found");

  if (force) {
    await removeAchievementFromPlayers(supabase, achievement.key, achievement.xpValue);
  } else {
    const usageCount = await countAchievementUsage(supabase, achievement.key, id);
    if (usageCount > 0) throw conflict("Achievement in use", { usageCount });
  }

  if (!(await deleteAdminAchievement(supabase, id))) throw notFound("Achievement not found");
  return NextResponse.json({ success: true });
});
