import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { getRecommendedCoaches } from "@/lib/services/coaching/coachRecommendationService";

/** GET /api/coaching/recommended — Coaches matching the player's library games */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();
  const coaches = await getRecommendedCoaches(supabase, user.id);
  return NextResponse.json({ coaches });
});
