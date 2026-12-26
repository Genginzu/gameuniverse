import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { GroupServerService } from "@/lib/services/groupServerService";

/**
 * GET /api/groups/mine — List groups the current user is a member of,
 * sorted alphabetically by name. Authentication required.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const groups = await GroupServerService.fetchMyGroups(user.id);
  return NextResponse.json({ groups });
});
