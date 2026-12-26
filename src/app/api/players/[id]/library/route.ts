import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { parsePaginationParams } from "@/lib/api-utils";
import { fetchPlayerLibraryPage } from "@/lib/services/playerLibraryPageService";
import { defineRoute } from "@/lib/api/route";

/**
 * GET /api/players/[id]/library — Paginated library for a player.
 * Returns games sorted by added_at desc with locale-aware titles.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const { searchParams } = new URL(request.url);
  const { page, limit } = parsePaginationParams(searchParams);
  const locale = searchParams.get("locale") || "fr";

  const supabase = await createRouteHandlerClient();
  const library = await fetchPlayerLibraryPage(supabase, params.id, { page, limit, locale });

  if (!library) {
    return NextResponse.json({ error: "Failed to fetch library" }, { status: 500 });
  }

  return NextResponse.json(library);
});
