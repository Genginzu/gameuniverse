import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { getLibraryStats } from "@/lib/services/library-route/libraryStatuses";

// GET /api/library/stats - Get user's library statistics
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();
  const stats = await getLibraryStats(supabase, user.id);
  if (!stats) {
    return NextResponse.json({ error: "Failed to fetch library statistics" }, { status: 500 });
  }
  return NextResponse.json(stats);
});
