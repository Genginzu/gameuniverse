import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, notFound } from "@/lib/api/route";
import {
  countAchievementUsage,
  findAchievementRef,
} from "@/lib/services/admin-achievements/achievementCatalog";

/**
 * GET /api/admin/achievements/[id]/usage
 * Returns the number of players who have unlocked this achievement.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id } = params;
  const supabase = getSupabaseAdmin();

  const achievement = await findAchievementRef(
    supabase,
    id,
    "Error fetching achievement for usage check"
  );
  if (!achievement) throw notFound("Achievement not found");

  const usageCount = await countAchievementUsage(supabase, achievement.key, id);
  return NextResponse.json({ usageCount });
});
