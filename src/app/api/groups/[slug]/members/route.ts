import { NextResponse } from "next/server";
import { defineRoute, notFound } from "@/lib/api/route";
import { GroupServerService } from "@/lib/services/groupServerService";
import { GroupMembersServerService } from "@/lib/services/groupMembersServerService";

/**
 * GET /api/groups/[slug]/members — List members of a group.
 * Access follows the group's RLS visibility (public groups: anyone; private: members only,
 * enforced at the DB level by group_members RLS policies).
 */
export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const access = await GroupServerService.getGroupAccess(params.slug);
  if (!access) throw notFound("Group not found");

  const members = await GroupMembersServerService.fetchMembers(access.id);
  return NextResponse.json({ members });
});
