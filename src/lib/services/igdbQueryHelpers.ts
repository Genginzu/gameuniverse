/** APICalypse field lists and pure helpers shared by IGDBService queries. */

import type { IGDBGame } from "@/types/igdb";

export const AGE_RATING_FIELDS =
  "age_ratings.id, age_ratings.organization, age_ratings.rating_category, age_ratings.synopsis, age_ratings.rating_content_descriptions";

export const LANGUAGE_SUPPORT_FIELDS =
  "language_supports.language.id, language_supports.language.name, language_supports.language.native_name, language_supports.language.locale, language_supports.language_support_type.id, language_supports.language_support_type.name";

export type PopularityValues = {
  visits: number | null;
  wantToPlay: number | null;
  playing: number | null;
};

type PopularityRow = { popularity_type: number; value: number };

/** Max observed value for popularity types 1 (Visits), 2 (Want to Play), 3 (Playing). */
export function maxPopularityByType(rows: PopularityRow[]): PopularityValues {
  const pickMax = (type: number): number | null => {
    const values = rows.filter((r) => r.popularity_type === type).map((r) => r.value);
    return values.length === 0 ? null : Math.max(...values);
  };
  return { visits: pickMax(1), wantToPlay: pickMax(2), playing: pickMax(3) };
}

export function groupBy<T, K>(items: T[], keyOf: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const bucket = map.get(key);
    if (bucket) bucket.push(item);
    else map.set(key, [item]);
  }
  return map;
}

export function mapById(games: IGDBGame[]): Map<number, IGDBGame> {
  return new Map(games.map((game) => [game.id, game]));
}

/** `where` clause requiring every word of the query in the name (case-insensitive contains). */
export function buildNameContainsClause(query: string): string {
  return query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.replace(/"/g, '\\"').replace(/\*/g, "\\*"))
    .map((word) => `name ~ *"${word}"*`)
    .join(" & ");
}
