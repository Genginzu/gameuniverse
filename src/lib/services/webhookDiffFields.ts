/**
 * Builds the field-by-field diff between an IGDB webhook payload and the local game
 * (used by `GET /api/admin/webhooks/events/[eventId]/diff`). Pure: no data access.
 */

import "server-only";

import {
  igdbCoverUrl,
  igdb1080pUrl,
  normalizeDate,
  sorted,
  unixToDate,
} from "@/lib/services/webhook-diff-helpers";
import type { DiffField, DiffFieldStatus } from "@/types/webhook-diff";

type ImageRef = { image_id: string } | number;

export interface LocalGameSnapshot {
  game: Record<string, unknown>;
  enTitle: string | null;
  enDescription: string | null;
  overrides: Set<string>;
  genres: string[];
  platforms: string[];
  companies: string[];
  screenshots: unknown[];
  artworks: unknown[];
  videos: string[];
  similarCount: number;
}

type AddField = (
  field: string,
  label: string,
  igdbValue: unknown,
  localValue: unknown,
  overrideField?: string
) => void;

/** Webhooks send raw id arrays, the API sends objects: only objects carry an image_id. */
function firstImageId(images: ImageRef[] | undefined): string | null {
  const first = images?.[0];
  if (first === null || first === undefined || typeof first === "number") return null;
  return first.image_id;
}

function addDirectFields(add: AddField, payload: Record<string, unknown>, local: LocalGameSnapshot) {
  const { game } = local;
  add("name", "fields.name", payload.name ?? null, local.enTitle, "translations");
  add("summary", "fields.summary", payload.summary ?? null, local.enDescription, "translations");
  add("storyline", "fields.storyline", payload.storyline ?? null, null, "translations");
  add("slug", "fields.slug", payload.slug ?? null, game.slug ?? null);

  const igdbDate = payload.first_release_date
    ? unixToDate(payload.first_release_date as number)
    : null;
  const localDate = game.release_date ? normalizeDate(game.release_date as string) : null;
  add("release_date", "fields.releaseDate", igdbDate, localDate, "release_date");

  add(
    "metascore",
    "fields.metascore",
    payload.aggregated_rating ? Math.round(payload.aggregated_rating as number) : null,
    game.metascore ?? null,
    "metascore"
  );

  const cover = payload.cover as { image_id?: string } | number | undefined;
  const coverImageId = typeof cover === "number" ? null : cover?.image_id;
  add(
    "cover_image",
    "fields.coverImage",
    coverImageId ? igdbCoverUrl(coverImageId) : null,
    game.cover_image_url ?? null,
    "cover_image"
  );

  const artworkId = firstImageId(payload.artworks as ImageRef[] | undefined);
  const screenshotId = firstImageId(payload.screenshots as ImageRef[] | undefined);
  const imageId = artworkId || screenshotId;
  add(
    "background_image",
    "fields.backgroundImage",
    imageId ? igdb1080pUrl(imageId) : null,
    game.background_image_url ?? null,
    "background_image"
  );
}

/** Webhooks send raw ids: only expanded objects carry displayable data. */
function objectsOnly<T>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is T => item !== null && typeof item === "object");
}

function companyList(payload: Record<string, unknown>) {
  const companies = objectsOnly<{
    company?: { name: string; slug: string };
    developer: boolean;
    publisher: boolean;
  }>(payload.involved_companies);
  const list: string[] = [];
  for (const ic of companies) {
    if (!ic.company?.name) continue;
    if (ic.developer) list.push(`${ic.company.name} (dev)`);
    if (ic.publisher) list.push(`${ic.company.name} (pub)`);
  }
  return list;
}

function addTaxonomyFields(add: AddField, payload: Record<string, unknown>, local: LocalGameSnapshot) {
  const igdbGenres = objectsOnly<{ slug: string; name: string }>(payload.genres);
  add(
    "genres",
    "fields.genres",
    sorted(igdbGenres.map((g) => g.name).filter(Boolean)).join(", ") || null,
    sorted(local.genres).join(", ") || null,
    "genres"
  );

  const igdbPlatforms =
    (payload.platforms as Array<{ id: number; name: string } | number> | undefined) ?? [];
  const platformNames = igdbPlatforms
    .map((p) => (typeof p === "number" ? null : p.name))
    .filter(Boolean) as string[];
  add(
    "platforms",
    "fields.platforms",
    sorted(platformNames).join(", ") || null,
    sorted(local.platforms).join(", ") || null,
    "platforms"
  );

  const localCoList = sorted(local.companies).map((c) => {
    const [slug, role] = c.split(":");
    return `${slug} (${role === "developer" ? "dev" : "pub"})`;
  });
  add(
    "companies",
    "fields.companies",
    sorted(companyList(payload)).join(", ") || null,
    localCoList.join(", ") || null,
    "companies"
  );
}

function addMediaFields(add: AddField, payload: Record<string, unknown>, local: LocalGameSnapshot) {
  const rawScreenshots = payload.screenshots as ImageRef[] | undefined;
  const rawArtworks = payload.artworks as ImageRef[] | undefined;
  add(
    "screenshots",
    "fields.screenshots",
    rawScreenshots?.length ? `${rawScreenshots.length} screenshot(s)` : null,
    local.screenshots.length ? `${local.screenshots.length} screenshot(s)` : null,
    "screenshots"
  );
  add(
    "artworks",
    "fields.artworks",
    rawArtworks?.length ? `${rawArtworks.length} artwork(s)` : null,
    local.artworks.length ? `${local.artworks.length} artwork(s)` : null,
    "artworks"
  );

  const igdbVideos = objectsOnly<{ video_id?: string; name?: string }>(payload.videos);
  add(
    "videos",
    "fields.videos",
    igdbVideos
      .map((v) => v.name || v.video_id)
      .filter(Boolean)
      .join(", ") || null,
    local.videos.join(", ") || null,
    "videos"
  );

  const igdbAgeRatings = objectsOnly<{ rating_category: number }>(payload.age_ratings);
  add(
    "age_ratings",
    "fields.ageRatings",
    igdbAgeRatings.length ? `${igdbAgeRatings.length} rating(s)` : null,
    null,
    "age_ratings"
  );

  const igdbSimilar = (payload.similar_games as number[] | undefined) ?? [];
  add(
    "similar_games",
    "fields.similarGames",
    igdbSimilar.length ? `${igdbSimilar.length} jeu(x)` : null,
    local.similarCount > 0 ? `${local.similarCount} jeu(x)` : null,
    "similar_games"
  );
}

function toDisplay(value: unknown): string | null {
  return value === null || value === undefined || value === "" ? null : String(value);
}

/** Same policy as the processor: IGDB empty keeps, local empty fills, else review. */
function legacyStatus(igdb: string | null, local: string | null, hasOverride: boolean): DiffFieldStatus {
  if (igdb === null) return "kept";
  if (igdb === local) return "unchanged";
  if (local === null && !hasOverride) return "filled";
  return "review";
}

/** Diff of events processed before the processor stored its own (field_diff). */
export function buildWebhookDiffFields(
  payload: Record<string, unknown>,
  local: LocalGameSnapshot
): DiffField[] {
  const fields: DiffField[] = [];
  const add: AddField = (field, label, igdbValue, localValue, overrideField) => {
    const hasOverride = overrideField ? local.overrides.has(overrideField) : false;
    const igdb = toDisplay(igdbValue);
    const current = toDisplay(localValue);
    const status = legacyStatus(igdb, current, hasOverride);
    fields.push({ field, label, igdbValue: igdb, localValue: current, status, hasOverride });
  };
  addDirectFields(add, payload, local);
  addTaxonomyFields(add, payload, local);
  addMediaFields(add, payload, local);
  return fields;
}