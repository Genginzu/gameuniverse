import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { CommunityServerService } from "@/lib/services/communityServerService";

/**
 * GET /api/communities/mine — List communities the current user is a member
 * of, sorted alphabetically by name. Authentication required.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const communities = await CommunityServerService.fetchMyCommunities(user.id);
  return NextResponse.json({ communities });
});
