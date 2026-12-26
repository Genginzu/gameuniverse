import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { searchAdminGames } from "@/lib/services/admin-games/searchAdminGames";

/**
 * GET /api/admin/games/search?q=...&locale=fr
 * Lightweight game search by title for admin use (autocomplete).
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";
    const locale = searchParams.get("locale") ?? "fr";
    // Allow callers (e.g. the admin link dialog) to request more results.
    const limit = Math.min(Math.max(Number(searchParams.get("limit") ?? "10") || 10, 1), 50);

    if (query.length < 2) {
      return NextResponse.json([]);
    }

    const supabase = await createRouteHandlerClient();
    return NextResponse.json(await searchAdminGames(supabase, { query, locale, limit }));
  } catch {
    return NextResponse.json([], { status: 200 });
  }
});
