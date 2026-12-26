import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";
import { listPostsByTag } from "@/lib/services/postFeedServerService";

const TAG_REGEX = /^[a-z0-9_-]+$/;

/**
 * GET /api/posts/tags/[tag] — posts carrying a tag, 20 per page (`?page=n`).
 * Also read in-process by the tag page (`src/lib/internal-api/routes.ts`) as a signed-out visitor.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const normalizedTag = params.tag.toLowerCase();
  if (!TAG_REGEX.test(normalizedTag)) {
    throw validationError(undefined, "Invalid tag format");
  }

  const page = Math.max(1, parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10) || 1);
  const supabase = await createRouteHandlerClient();
  const response = await listPostsByTag(supabase, normalizedTag, page);
  if (!response) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  return NextResponse.json(response);
});
