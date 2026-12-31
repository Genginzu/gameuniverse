/**
 * Maps the per-field outcome stored by the igdb-processor on a webhook event
 * (`igdb_webhook_events.field_diff`) to the admin diff rows.
 */

import type { DiffField, DiffFieldStatus } from "@/types/webhook-diff";

interface StoredValue {
  display: string | null;
  count: number;
}

interface StoredDiffEntry {
  field: string;
  decision: DiffFieldStatus;
  hasOverride: boolean;
  incoming: StoredValue | null;
  local: StoredValue;
}

const FIELD_LABELS: Record<string, string> = {
  name: "fields.name",
  summary: "fields.summary",
  storyline: "fields.storyline",
  slug: "fields.slug",
  release_date: "fields.releaseDate",
  metascore: "fields.metascore",
  cover_image: "fields.coverImage",
  background_image: "fields.backgroundImage",
  genres: "fields.genres",
  platforms: "fields.platforms",
  companies: "fields.companies",
  screenshots: "fields.screenshots",
  artworks: "fields.artworks",
  videos: "fields.videos",
  age_ratings: "fields.ageRatings",
  similar_games: "fields.similarGames",
  themes: "fields.themes",
  game_modes: "fields.gameModes",
  player_perspectives: "fields.playerPerspectives",
  multiplayer_modes: "fields.multiplayerModes",
  franchises: "fields.franchises",
  keywords: "fields.keywords",
  game_engines: "fields.gameEngines",
  websites: "fields.websites",
  igdb_rating: "fields.igdbRating",
};

const STATUSES: ReadonlySet<string> = new Set(["unchanged", "filled", "review", "kept", "overwritten"]);

function isStoredEntry(value: unknown): value is StoredDiffEntry {
  const entry = value as StoredDiffEntry | null;
  return (
    typeof entry?.field === "string" &&
    entry.field in FIELD_LABELS &&
    STATUSES.has(entry.decision) &&
    typeof entry.local === "object"
  );
}

/** Diff rows from the stored outcome, or null when the event has none. */
export function storedDiffToFields(fieldDiff: unknown): DiffField[] | null {
  if (!Array.isArray(fieldDiff) || fieldDiff.length === 0) return null;
  return fieldDiff.filter(isStoredEntry).map((entry) => ({
    field: entry.field,
    label: FIELD_LABELS[entry.field],
    igdbValue: entry.incoming?.display ?? null,
    localValue: entry.local?.display ?? null,
    igdbCount: entry.incoming?.count,
    localCount: entry.local?.count,
    status: entry.decision,
    hasOverride: Boolean(entry.hasOverride),
  }));
}
