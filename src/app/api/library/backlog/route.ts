import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listBacklogGames } from "@/lib/services/library-route/listBacklogGames";

// GET /api/library/backlog - Non-completed library games, ordered for the backlog manager.
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();
  const games = await listBacklogGames(supabase, user.id);
  if (!games) {
    return NextResponse.json({ error: "Failed to fetch backlog" }, { status: 500 });
  }
  return NextResponse.json({ games });
});
