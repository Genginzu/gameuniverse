import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { countPendingFriendRequests } from "@/lib/services/friendRequestCountService";
import { defineRoute } from "@/lib/api/route";
import type { PendingCountResponse } from "@/types/friendship";

/**
 * GET /api/players/me/friends/pending-count
 * Returns the number of pending friend requests received by the authenticated player.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();
  const count = await countPendingFriendRequests(supabase, user.id);

  if (count === null) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  const response: PendingCountResponse = { count };
  return NextResponse.json(response);
});
