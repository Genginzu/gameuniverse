import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { DiscussionServerService } from "@/lib/services/discussionServerService";

/**
 * GET /api/discussions/unread-count — Get total unread message count.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const count = await DiscussionServerService.getUnreadCount(user.id);
  return NextResponse.json({ count });
});
