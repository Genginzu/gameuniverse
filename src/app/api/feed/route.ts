import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { FriendsFeedServerService } from "@/lib/services/friendsFeedServerService";
import type { FeedEventType } from "@/types/feed";

const VALID_TYPES: FeedEventType[] = [
  "review",
  "post",
  "comment",
  "library",
  "playtime",
  "favorite",
  "collection",
  "friendship",
  "session",
  "achievement",
];

function parsePage(searchParams: URLSearchParams): number {
  const raw = searchParams.get("page");
  if (raw === null) return 1;
  const parsed = parseInt(raw, 10);
  return !isNaN(parsed) && parsed >= 1 ? parsed : 1;
}

function parseType(searchParams: URLSearchParams): FeedEventType | null {
  const raw = searchParams.get("type");
  if (!raw) return null;
  return VALID_TYPES.includes(raw as FeedEventType) ? (raw as FeedEventType) : null;
}

export const GET = defineRoute({ auth: "required" }, async ({ request, user }) => {
  const searchParams = request.nextUrl.searchParams;
  const feedResponse = await FriendsFeedServerService.fetchFriendsFeed(
    user.id,
    searchParams.get("locale") || "fr",
    parseType(searchParams),
    parsePage(searchParams)
  );
  return NextResponse.json(feedResponse);
});
