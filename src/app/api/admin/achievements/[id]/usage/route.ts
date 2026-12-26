import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound } from "@/lib/api/route";
import {
  countAchievementUsage,
  findAchievementKey,
} from "@/lib/services/admin-achievements/achievementCatalog";

/**
 * GET /api/admin/achievements/[id]/usage
 * Returns the number of players who have unlocked this achievement.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id } = params;
  const supabase = await createRouteHandlerClient();

  const key = await findAchievementKey(supabase, id, "Error fetching achievement for usage check");
  if (!key) throw notFound("Achievement not found");

  const usageCount = await countAchievementUsage(supabase, key, id);
  return NextResponse.json({ usageCount });
});
