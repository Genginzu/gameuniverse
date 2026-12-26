import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { parsePaginationParams } from "@/lib/api-utils";
import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { listCoaches } from "@/lib/services/coaching/coachListingService";

/** GET /api/coaching — public coach directory with filters, pagination and featured sections. */
export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const { page, limit } = parsePaginationParams(searchParams);

  const supabase = await createRouteHandlerClient();
  const result = await listCoaches(supabase, {
    search: searchParams.get("search")?.trim() || "",
    gameSlug: searchParams.get("game")?.trim() || "",
    minRating: searchParams.get("min_rating"),
    maxPrice: searchParams.get("max_price"),
    sortKey: searchParams.get("sort") || "rating",
    locale: searchParams.get("locale") || "fr",
    page,
    limit,
  });

  if (!result.ok) {
    logger.error("Error fetching coaches", { error: result.error });
    return NextResponse.json({ error: "Failed to fetch coaches" }, { status: 500 });
  }

  return NextResponse.json(result.body);
});
