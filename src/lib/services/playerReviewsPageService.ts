/** One page of a player's reviews with pagination and stats for `/api/players/[id]/reviews`. */

import "server-only";

import { PlayerReviewsServerService } from "@/lib/services/playerReviewsServerService";
import type { PlayerReviewsResponse, ReviewSortOption } from "@/types/playerReview";

const PAGE_SIZE = 10;

const EMPTY_STATS: PlayerReviewsResponse["stats"] = {
  totalCount: 0,
  averageRating: null,
  distribution: [
    { range: "0-5", count: 0, percentage: 0 },
    { range: "6-10", count: 0, percentage: 0 },
    { range: "11-15", count: 0, percentage: 0 },
    { range: "16-20", count: 0, percentage: 0 },
  ],
};

export async function fetchPlayerReviewsPage(
  playerId: string,
  options: { locale: string; sort: ReviewSortOption; page: number }
): Promise<PlayerReviewsResponse> {
  const { locale, sort, page } = options;
  const { reviews, totalCount } = await PlayerReviewsServerService.fetchPlayerReviews(
    playerId,
    locale,
    sort,
    page
  );

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const stats =
    page === 1
      ? await PlayerReviewsServerService.fetchPlayerReviewsStats(playerId)
      : structuredClone(EMPTY_STATS);

  return {
    reviews,
    stats,
    pagination: { currentPage: page, totalPages, hasNextPage: page < totalPages },
  };
}
