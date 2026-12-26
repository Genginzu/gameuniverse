import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { searchAdminPlayers } from "@/lib/services/admin-achievements/playerAchievements";

/**
 * GET /api/admin/achievements/players/search?q=<term>
 * Search profiles by username (ilike) or by exact UUID id.
 * Returns up to 20 results. Empty query returns empty array.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query) return NextResponse.json({ players: [] });

  const supabase = await createRouteHandlerClient();
  const players = await searchAdminPlayers(supabase, query);
  return NextResponse.json({ players });
});
