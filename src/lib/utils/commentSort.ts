/** Ordering of character comments returned by `GET /api/comments`. */

/** Sort comments by creation date descending (most recent first). */
export function sortCommentsByDateDesc<T extends { createdAt: string }>(comments: T[]): T[] {
  return [...comments].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}
