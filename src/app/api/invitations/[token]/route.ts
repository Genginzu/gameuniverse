import { NextResponse } from "next/server";
import { defineRoute, notFound } from "@/lib/api/route";
import { GroupInvitationsServerService } from "@/lib/services/groupInvitationsServerService";

/**
 * GET /api/invitations/[token] — Fetch invitation details (group name/image,
 * inviter, status) for the acceptance page. No authentication required to
 * view — RLS on group_invitations still restricts row access to the invited
 * player or group owner/admins once acted upon via accept/decline.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const invitation = await GroupInvitationsServerService.fetchInvitationByToken(params.token);
  if (!invitation) throw notFound("Invitation not found");
  return NextResponse.json({ invitation });
});
