import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { NotificationServerService } from "@/lib/services/notificationServerService";
import { NOTIFICATION_CATEGORIES, typesForCategory } from "@/lib/notifications/notificationKinds";
import type { NotificationCategory } from "@/types/notification";

function parseStatus(value: string | null): "all" | "unread" | "read" {
  return value === "unread" || value === "read" ? value : "all";
}

function parseCategory(value: string | null): NotificationCategory | "all" {
  return value && (NOTIFICATION_CATEGORIES as readonly string[]).includes(value)
    ? (value as NotificationCategory)
    : "all";
}

/**
 * GET /api/notifications
 *
 * Two modes:
 *  - Bell dropdown (default): returns the latest unread notifications only,
 *    shape `{ notifications }`.
 *  - Notification center: when `page`, `type` or `status` is present, returns a
 *    paginated/filterable slice, shape `{ notifications, total }`.
 */
export const GET = defineRoute({ auth: "required" }, async ({ request, user }) => {
  const searchParams = request.nextUrl.searchParams;
  const limit = Number(searchParams.get("limit")) || 20;
  const isCenterMode =
    searchParams.has("page") || searchParams.has("type") || searchParams.has("status");

  if (isCenterMode) {
    const { notifications, total } = await NotificationServerService.getAll(user.id, {
      page: Number(searchParams.get("page")) || 1,
      limit,
      types: typesForCategory(parseCategory(searchParams.get("type"))),
      status: parseStatus(searchParams.get("status")),
    });
    return NextResponse.json({ notifications, total });
  }

  const notifications = await NotificationServerService.getUnread(user.id, limit);
  return NextResponse.json({ notifications });
});
