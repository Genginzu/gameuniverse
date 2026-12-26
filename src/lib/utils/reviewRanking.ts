/** Average rating and ordering of game reviews returned by `GET /api/reviews`. */

/** Average rating of a list of reviews, or null if the list is empty. */
export function computeAverageRating(reviews: { rating: number }[]): number | null {
  if (reviews.length === 0) return null;
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
  return sum / reviews.length;
}

/**
 * Sort reviews by helpful vote count descending, then by date descending as tiebreaker.
 * The current user's review (if any) is always placed first.
 */
export function sortReviewsByHelpfulVotes<
  T extends { userId: string | null; voteCounts: { helpful: number }; createdAt: string },
>(reviews: T[], currentUserId: string | null): T[] {
  return [...reviews].sort((a, b) => {
    if (currentUserId) {
      if (a.userId === currentUserId) return -1;
      if (b.userId === currentUserId) return 1;
    }
    const diff = b.voteCounts.helpful - a.voteCounts.helpful;
    if (diff !== 0) return diff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}
