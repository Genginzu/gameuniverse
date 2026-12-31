/**
 * Normalises what an IGDB games webhook carries, field by field.
 *
 * Webhook payloads hold raw ids for every sub-entity (cover, genres,
 * platforms, companies...). Those fields are read from the game fetched
 * from the IGDB API instead; when that fetch failed they are reported as
 * "not sent" so nothing local is overwritten. A field whose key is absent
 * from the payload is also "not sent".
 *
 * Pure module (no runtime dependency): shared with the bun test suite.
 */

import {
  IGDB_ALL_RATINGS,
  IGDB_RATING_CATEGORIES,
  type IGDBAgeRating,
  type IGDBGame,
  type IGDBMultiplayerMode,
  type IGDBNamedEntity,
} from "../igdb-types.ts";
import {
  type FieldValue,
  countedListValue,
  imageValue,
  namedListValue,
  textValue,
} from "./field-values.ts";

export const REVIEW_FIELDS = [
  "name",
  "summary",
  "storyline",
  "slug",
  "release_date",
  "metascore",
  "cover_image",
  "background_image",
  "genres",
  "platforms",
  "companies",
  "screenshots",
  "artworks",
  "videos",
  "age_ratings",
  "similar_games",
  "themes",
  "game_modes",
  "player_perspectives",
  "multiplayer_modes",
  "franchises",
  "keywords",
  "game_engines",
  "websites",
  "igdb_rating",
] as const;

export type ReviewField = (typeof REVIEW_FIELDS)[number];

export type FieldValues = Partial<Record<ReviewField, FieldValue>>;

/**
 * Fields refreshed on every update without admin review: the IGDB rating is
 * a stat, similar games are informational only.
 */
export const VOLATILE_FIELDS: ReadonlySet<ReviewField> = new Set(["igdb_rating", "similar_games"]);

export const NAMED_METADATA_FIELDS = [
  "themes",
  "game_modes",
  "player_perspectives",
  "keywords",
  "game_engines",
] as const;

const IMAGE_BASE = "https://images.igdb.com/igdb/image/upload";
const coverUrl = (id: string) => `${IMAGE_BASE}/t_cover_big/${id}.jpg`;
const fullHdUrl = (id: string) => `${IMAGE_BASE}/t_1080p/${id}.jpg`;

type Payload = Record<string, unknown>;

function isObjectList(value: unknown): value is Array<Record<string, unknown>> {
  return Array.isArray(value) && value.length > 0 && typeof value[0] === "object";
}

/** Expanded value of a payload key, or undefined when it cannot be resolved. */
function expanded(payload: Payload, game: IGDBGame | null, key: keyof IGDBGame): unknown {
  if (!(key in payload)) return undefined;
  if (game) return game[key] ?? null;
  const raw = payload[key];
  if (isObjectList(raw)) return raw;
  if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) return raw;
  return undefined;
}

function imageIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (item as { image_id?: string } | null)?.image_id)
    .filter((id): id is string => Boolean(id));
}

function namedEntries(value: unknown, prefix = ""): Array<{ key: string; name?: string }> {
  const list = Array.isArray(value) ? value : value != null ? [value] : [];
  return list
    .map((entry: number | IGDBNamedEntity) =>
      typeof entry === "number"
        ? { key: `${prefix}${entry}` }
        : { key: entry?.id != null ? `${prefix}${entry.id}` : "", name: entry?.name }
    )
    .filter((entry) => entry.key !== "");
}

function scalarValues(payload: Payload): FieldValues {
  const values: FieldValues = {};
  if ("name" in payload) values.name = textValue(payload.name);
  if ("summary" in payload) values.summary = textValue(payload.summary);
  if ("storyline" in payload) values.storyline = textValue(payload.storyline);
  if ("slug" in payload) values.slug = textValue(payload.slug);
  if ("first_release_date" in payload) {
    const ts = payload.first_release_date;
    values.release_date =
      typeof ts === "number" ? textValue(new Date(ts * 1000).toISOString().split("T")[0]) : textValue(null);
  }
  return values;
}

function imageValues(payload: Payload, game: IGDBGame | null): FieldValues {
  const values: FieldValues = {};
  const cover = expanded(payload, game, "cover") as { image_id?: string } | null | undefined;
  if (cover !== undefined) values.cover_image = imageValue(cover?.image_id ? coverUrl(cover.image_id) : null);

  const artworks = expanded(payload, game, "artworks");
  const screenshots = expanded(payload, game, "screenshots");
  if (artworks !== undefined) values.artworks = countedListValue(imageIds(artworks));
  if (screenshots !== undefined) values.screenshots = countedListValue(imageIds(screenshots));
  if (artworks !== undefined || screenshots !== undefined) {
    const backgroundId = imageIds(artworks)[0] ?? imageIds(screenshots)[0];
    values.background_image = imageValue(backgroundId ? fullHdUrl(backgroundId) : null);
  }

  const videos = expanded(payload, game, "videos");
  if (videos !== undefined) {
    const ids = (Array.isArray(videos) ? videos : [])
      .map((video) => (video as { video_id?: string } | null)?.video_id)
      .filter((id): id is string => Boolean(id));
    values.videos = countedListValue(ids);
  }
  return values;
}

function companyEntries(value: unknown): Array<{ key: string; name: string }> {
  const entries: Array<{ key: string; name: string }> = [];
  for (const ic of Array.isArray(value) ? value : []) {
    const company = (ic as { company?: { slug?: string; name?: string } } | null)?.company;
    if (!company?.slug) continue;
    const name = company.name ?? company.slug;
    if (ic.developer) entries.push({ key: `${company.slug}:developer`, name: `${name} (dev)` });
    if (ic.publisher) entries.push({ key: `${company.slug}:publisher`, name: `${name} (pub)` });
  }
  return entries;
}

/** Same identity as the local tables: rating system code + rating code. */
export function ageRatingEntry(system: string, code: string, name?: string | null) {
  return { key: `${system}:${code}`, name: name || `${system} ${code}` };
}

function ageRatingEntries(value: unknown): Array<{ key: string; name: string }> {
  const entries: Array<{ key: string; name: string }> = [];
  for (const rating of (Array.isArray(value) ? value : []) as Array<IGDBAgeRating | number>) {
    if (typeof rating !== "object" || rating === null) continue;
    const system = IGDB_RATING_CATEGORIES[rating.organization ?? -1];
    if (!system || rating.rating_category === undefined) continue;
    const info = IGDB_ALL_RATINGS[rating.rating_category];
    entries.push(ageRatingEntry(system, info?.code ?? String(rating.rating_category), info?.name));
  }
  return entries;
}

function taxonomyValues(payload: Payload, game: IGDBGame | null): FieldValues {
  const values: FieldValues = {};
  const genres = expanded(payload, game, "genres");
  if (genres !== undefined) {
    const list = (Array.isArray(genres) ? genres : []) as Array<{ slug?: string; name?: string }>;
    values.genres = namedListValue(list.map((g) => ({ key: g?.slug ?? "", name: g?.name })));
  }
  const platforms = expanded(payload, game, "platforms");
  if (platforms !== undefined) values.platforms = namedListValue(namedEntries(platforms));
  const companies = expanded(payload, game, "involved_companies");
  if (companies !== undefined) values.companies = namedListValue(companyEntries(companies));
  if ("age_ratings" in payload && game) {
    values.age_ratings = namedListValue(ageRatingEntries(game.age_ratings));
  }
  if ("similar_games" in payload) {
    const ids = (game?.similar_games ?? payload.similar_games) as unknown;
    values.similar_games = countedListValue((Array.isArray(ids) ? ids : []).map(String));
  }
  return values;
}

export function multiplayerSignature(mode: IGDBMultiplayerMode): string {
  const platform = typeof mode.platform === "object" ? mode.platform?.id : mode.platform;
  const max = (n: number | undefined) => (n ? String(n) : "-");
  return [
    platform ?? "all",
    mode.campaigncoop ? 1 : 0,
    mode.dropin ? 1 : 0,
    mode.lancoop ? 1 : 0,
    mode.offlinecoop ? 1 : 0,
    max(mode.offlinecoopmax),
    max(mode.offlinemax),
    mode.onlinecoop ? 1 : 0,
    max(mode.onlinecoopmax),
    max(mode.onlinemax),
    mode.splitscreen ? 1 : 0,
    mode.splitscreenonline ? 1 : 0,
  ].join("|");
}

function metadataValues(payload: Payload, game: IGDBGame | null): FieldValues {
  const values: FieldValues = {};
  for (const field of NAMED_METADATA_FIELDS) {
    if (!(field in payload) || !game) continue;
    values[field] = namedListValue(namedEntries(game[field]));
  }
  const franchiseKeys = ["franchise", "franchises", "collections"];
  if (game && franchiseKeys.some((key) => key in payload)) {
    values.franchises = namedListValue([
      ...namedEntries(game.franchise, "f:"),
      ...namedEntries(game.franchises, "f:"),
      ...namedEntries(game.collections, "c:"),
    ]);
  }
  if ("websites" in payload && game) {
    const urls = (game.websites ?? [])
      .map((site) => (typeof site === "object" ? site.url?.trim() : undefined))
      .filter((url): url is string => Boolean(url));
    values.websites = namedListValue(urls.map((url) => ({ key: url })));
  }
  if ("multiplayer_modes" in payload && game) {
    const modes = (game.multiplayer_modes ?? []).filter(
      (mode): mode is IGDBMultiplayerMode => typeof mode === "object"
    );
    values.multiplayer_modes = countedListValue(modes.map(multiplayerSignature));
  }
  if ("total_rating" in payload) {
    const rating = payload.total_rating;
    values.igdb_rating = textValue(typeof rating === "number" ? rating.toFixed(2) : null);
  }
  return values;
}

/** Per-field IGDB values; `game` is the API game (null when the fetch failed). */
export function incomingFieldValues(payload: Payload, game: IGDBGame | null): FieldValues {
  return {
    ...scalarValues(payload),
    ...imageValues(payload, game),
    ...taxonomyValues(payload, game),
    ...metadataValues(payload, game),
  };
}

/** True when the payload carries a field resolved through the IGDB API. */
export function needsIgdbGame(payload: Payload): boolean {
  return [
    "cover",
    "artworks",
    "screenshots",
    "videos",
    "genres",
    "platforms",
    "involved_companies",
    "age_ratings",
    "websites",
    "multiplayer_modes",
    ...NAMED_METADATA_FIELDS,
    "franchise",
    "franchises",
    "collections",
  ].some((key) => key in payload);
}
