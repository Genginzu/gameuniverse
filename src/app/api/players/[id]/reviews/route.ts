import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { fetchPlayerReviewsPage } from "@/lib/services/playerReviewsPageService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import type { ReviewSortOption } from "@/types/playerReview";

/** Valid sort options */
const VALID_SORT_OPTIONS: Set<string> = new Set([
  "date_desc",
  "date_asc",
  "rating_desc",
  "rating_asc",
]);

/**
 * Parse and validate the page query parameter.
 * Returns 1 for invalid or missing values.
 */
function parsePage(searchParams: URLSearchParams): number {
  const raw = searchParams.get("page");
  if (raw === null) return 1;

  const parsed = parseInt(raw, 10);
  return !isNaN(parsed) && parsed >= 1 ? parsed : 1;
}

/**
 * Parse the sort query parameter.
 * Falls back to "date_desc" for invalid or missing values.
 */
function parseSort(searchParams: URLSearchParams): ReviewSortOption {
  const raw = searchParams.get("sort");
  if (raw !== null && VALID_SORT_OPTIONS.has(raw)) {
    return raw as ReviewSortOption;
  }
  return "date_desc";
}

/**
 * GET /api/players/[id]/reviews — Returns paginated reviews for a player.
 *
 * Query params:
 *  - page   (number, default 1)       — page number
 *  - sort   (ReviewSortOption)         — sort order, default "date_desc"
 *  - locale (string, default "fr")     — language for game translations
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const { id: playerId } = params;

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  const playerExists = await PlayerService.playerExists(playerId);
  if (!playerExists) throw notFound("Player not found");

  const { searchParams } = request.nextUrl;
  const response = await fetchPlayerReviewsPage(playerId, {
    page: parsePage(searchParams),
    sort: parseSort(searchParams),
    locale: searchParams.get("locale") || "fr",
  });

  return NextResponse.json(response);
});
