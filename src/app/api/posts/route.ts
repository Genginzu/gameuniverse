import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";
import {
  emptyPostsPage,
  listPostsByTag,
  listRecentPosts,
  searchPostsByTag,
} from "@/lib/services/postFeedServerService";

const TAG_REGEX = /^[a-z0-9_-]+$/;

/**
 * GET /api/posts — recent public posts feed.
 * Optional `?tag=xxx` filters posts by an exact normalized tag.
 * `?page=n` paginates (20 per page).
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const searchParams = request.nextUrl.searchParams;
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10) || 1);
  const rawTag = searchParams.get("tag");
  const tag = rawTag ? rawTag.toLowerCase() : null;
  const rawSearch = searchParams.get("search");
  const search = rawSearch ? rawSearch.toLowerCase().replace(/[^a-z0-9_-]/g, "") : null;

  if (tag && !TAG_REGEX.test(tag)) {
    throw validationError(undefined, "Invalid tag format");
  }

  const supabase = await createRouteHandlerClient();

  let response;
  if (search) {
    // Wildcard tag search: matches posts whose tags contain the query substring.
    if (search.length < 3) return NextResponse.json(emptyPostsPage(page));
    response = await searchPostsByTag(supabase, search, page);
  } else if (tag) {
    response = await listPostsByTag(supabase, tag, page);
  } else {
    response = await listRecentPosts(supabase, page);
  }

  if (!response) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  return NextResponse.json(response);
});
