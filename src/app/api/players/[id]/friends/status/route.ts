import { NextResponse } from "next/server";
import { FriendServerService } from "@/lib/services/friendServerService";
import { defineRoute } from "@/lib/api/route";

/**
 * GET /api/players/[id]/friends/status
 * Returns the relationship status between the authenticated user and the target player.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user, params }) => {
  const result = await FriendServerService.getRelationshipStatus(user.id, params.id);
  return NextResponse.json(result);
});
