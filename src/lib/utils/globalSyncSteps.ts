/**
 * Steps of the admin global sync pipeline, in tab order, each with the
 * `igdb_global_sync` flag set once the step has processed the game. A game is
 * done when it is linked to a local game and every flag is true.
 */

export const GLOBAL_SYNC_STEPS = [
  { key: "sync", column: "is_synced" },
  { key: "screenshots", column: "is_screenshots_synced" },
  { key: "artworks", column: "is_artworks_synced" },
  { key: "videos", column: "is_videos_synced" },
  { key: "classifications", column: "is_classifications_synced" },
  { key: "languages", column: "is_languages_synced" },
  { key: "versions", column: "is_versions_synced" },
  { key: "playtime", column: "is_playtime_synced" },
  { key: "popularity", column: "is_popularity_synced" },
  { key: "colors", column: "is_colors_synced" },
  { key: "metascore", column: "is_metascore_synced" },
] as const;

export type GlobalSyncStepColumn = (typeof GLOBAL_SYNC_STEPS)[number]["column"];

export type GlobalSyncStepFlags = Partial<Record<GlobalSyncStepColumn, boolean | null>>;

export function completedStepCount(entry: GlobalSyncStepFlags): number {
  return GLOBAL_SYNC_STEPS.filter((step) => entry[step.column] === true).length;
}

export function isGlobalSyncEntryDone(
  entry: GlobalSyncStepFlags & { matched_game_id: string | null }
): boolean {
  return entry.matched_game_id !== null && completedStepCount(entry) === GLOBAL_SYNC_STEPS.length;
}

/** PostgREST `or` filter matching entries with at least one step left. */
export const PENDING_STEPS_FILTER = [
  "matched_game_id.is.null",
  ...GLOBAL_SYNC_STEPS.map((step) => `${step.column}.not.is.true`),
].join(",");
