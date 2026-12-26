import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { NotificationServerService } from "@/lib/services/notificationServerService";

/**
 * GET /api/notifications/count — Return unread notification count for the authenticated user.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const count = await NotificationServerService.getUnreadCount(user.id);
  return NextResponse.json({ count });
});
