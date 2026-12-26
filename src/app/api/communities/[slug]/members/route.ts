import { NextResponse } from "next/server";
import { defineRoute, notFound } from "@/lib/api/route";
import { CommunityServerService } from "@/lib/services/communityServerService";
import { CommunityMembersServerService } from "@/lib/services/communityMembersServerService";

/**
 * GET /api/communities/[slug]/members — List members of a community.
 * Access follows the community's RLS visibility (public communities: anyone; private:
 * members only, enforced at the DB level by community_members RLS policies).
 */
export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const access = await CommunityServerService.getCommunityAccess(params.slug);
  if (!access) throw notFound("Community not found");

  const members = await CommunityMembersServerService.fetchMembers(access.id);
  return NextResponse.json({ members });
});
