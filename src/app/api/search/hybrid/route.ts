import { NextResponse } from "next/server";
import { defineRoute, validationError } from "@/lib/api/route";
import { HybridSearchService } from "@/lib/services/hybridSearchService";
import type { HybridSearchResponse } from "@/types/search";
import { logger } from "@/lib/logger";

/** Integer query param clamped to [1, max], `fallback` when missing or not a number. */
function clampedLimit(value: string | null, fallback: number, max: number): number {
  const parsed = parseInt(value || String(fallback), 10);
  return Math.min(max, Math.max(1, isNaN(parsed) ? fallback : parsed));
}

/**
 * GET /api/search/hybrid
 *
 * Performs a hybrid search combining local Supabase database and IGDB API results.
 *
 * Query Parameters:
 * - query (required): Search query string (minimum 2 characters)
 * - locale (optional): Locale for translations (default: "fr")
 * - localLimit (optional): Maximum local results (default: 5, max: 500)
 * - igdbLimit (optional): Maximum IGDB results (default: 5, max: 499, to allow the hasMore check)
 *
 * Search fans out to IGDB + DB: rate limited per user, else per client IP.
 */
export const GET = defineRoute({ auth: "optional", rateLimit: "search" }, async ({ request }) => {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get("query")?.trim() || "";
  if (query.length < 2) {
    throw validationError(undefined, "Query must be at least 2 characters long");
  }

  try {
    const searchResult = await HybridSearchService.search({
      query,
      locale: searchParams.get("locale") || "fr",
      localLimit: clampedLimit(searchParams.get("localLimit"), 5, 500),
      igdbLimit: clampedLimit(searchParams.get("igdbLimit"), 5, 499),
    });

    const response: HybridSearchResponse = {
      results: HybridSearchService.toSearchResultItems(
        searchResult.localGames,
        searchResult.igdbGames
      ),
      localCount: searchResult.localGames.length,
      igdbCount: searchResult.igdbGames.length,
      hasMore: searchResult.hasMore,
      ...(searchResult.errors.length > 0 && { warnings: searchResult.errors }),
    };
    return NextResponse.json(response);
  } catch (error) {
    logger.error("Error in hybrid search API", { error });
    return NextResponse.json({ error: "Internal server error during search" }, { status: 500 });
  }
});
