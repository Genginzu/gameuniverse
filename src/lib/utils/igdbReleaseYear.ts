/** Oldest release year offered by the global sync download. */
export const GLOBAL_SYNC_FIRST_YEAR = 1958;

/** `[start, end)` Unix timestamps (seconds, UTC) of a calendar year, as IGDB's `first_release_date`. */
export function releaseYearRange(year: number): { start: number; end: number } {
  return {
    start: Date.UTC(year, 0, 1) / 1000,
    end: Date.UTC(year + 1, 0, 1) / 1000,
  };
}

/** Years selectable for the download, newest first (next year included for announced games). */
export function globalSyncYears(now: Date = new Date()): number[] {
  const last = now.getUTCFullYear() + 1;
  return Array.from({ length: last - GLOBAL_SYNC_FIRST_YEAR + 1 }, (_, i) => last - i);
}
