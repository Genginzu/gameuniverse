import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listTrendingTags } from "@/lib/services/postFeedServerService";
import type { TrendingTagsResponse } from "@/types/post";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const parsed = parseInt(request.nextUrl.searchParams.get("limit") ?? "", 10);
  const limit = Number.isNaN(parsed) ? DEFAULT_LIMIT : Math.min(Math.max(1, parsed), MAX_LIMIT);

  const supabase = await createRouteHandlerClient();
  const tags = await listTrendingTags(supabase, limit);
  if (!tags) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  const response: TrendingTagsResponse = { tags };
  return NextResponse.json(response);
});
