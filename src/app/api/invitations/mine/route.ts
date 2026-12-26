import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { fetchMyInvitations } from "@/lib/services/groupInvitationsMineQueries";

/**
 * GET /api/invitations/mine — List pending group invitations addressed to
 * the current user. Authentication required.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const invitations = await fetchMyInvitations(user.id);
  return NextResponse.json({ invitations });
});
