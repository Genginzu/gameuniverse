/**
 * IGDB API Types
 * Types for interacting with the Internet Game Database API
 */

export interface IGDBAuthToken {
  access_token: string;
  expires_in: number;
  token_type: string;
  expires_at: number; // Calculated timestamp for expiration
}

export interface IGDBLanguageSupport {
  language: {
    id: number;
    name: string;
    native_name: string;
    locale: string; // ISO code like 'en-US', 'fr-FR'
  };
  language_support_type: {
    id: number;
    name: string; // 'Audio', 'Subtitles', 'Interface'
  };
}

/**
 * IGDB Age Rating
 * See: https://api-docs.igdb.com/#age-rating
 */
export interface IGDBAgeRating {
  id: number;
  organization: number; // 1=ESRB, 2=PEGI, 3=CERO, 4=USK, 5=GRAC, 6=CLASS_IND, 7=ACB
  rating_category: number; // Rating value (varies by organization)
  synopsis?: string;
  rating_content_descriptions?: number[]; // Array of content descriptor IDs
  content_descriptions?: Array<{
    category: number;
    description: string;
  }>;
  rating_cover_url?: string;
  // Deprecated fields (kept for backwards compatibility)
  category?: number;
  rating?: number;
}

// IGDB Age Rating Organizations
export const IGDB_RATING_CATEGORIES: Record<number, string> = {
  1: "ESRB",
  2: "PEGI",
  3: "CERO",
  4: "USK",
  5: "GRAC",
  6: "CLASS_IND",
  7: "ACB",
};

// All IGDB rating_category mappings
export const IGDB_ALL_RATINGS: Record<
  number,
  { code: string; name: string; age: number | null; system: string }
> = {
  // ESRB (organization 1)
  1: { code: "RP", name: "Rating Pending", age: null, system: "ESRB" },
  2: { code: "EC", name: "Early Childhood", age: 3, system: "ESRB" },
  3: { code: "E", name: "Everyone", age: 6, system: "ESRB" },
  4: { code: "E10", name: "Everyone 10+", age: 10, system: "ESRB" },
  5: { code: "T", name: "Teen", age: 13, system: "ESRB" },
  6: { code: "M", name: "Mature 17+", age: 17, system: "ESRB" },
  7: { code: "AO", name: "Adults Only 18+", age: 18, system: "ESRB" },
  // PEGI (organization 2)
  8: { code: "3", name: "PEGI 3", age: 3, system: "PEGI" },
  9: { code: "7", name: "PEGI 7", age: 7, system: "PEGI" },
  10: { code: "12", name: "PEGI 12", age: 12, system: "PEGI" },
  11: { code: "16", name: "PEGI 16", age: 16, system: "PEGI" },
  12: { code: "18", name: "PEGI 18", age: 18, system: "PEGI" },
  // CERO (organization 3)
  13: { code: "A", name: "CERO A", age: 0, system: "CERO" },
  14: { code: "B", name: "CERO B", age: 12, system: "CERO" },
  15: { code: "C", name: "CERO C", age: 15, system: "CERO" },
  16: { code: "D", name: "CERO D", age: 17, system: "CERO" },
  17: { code: "Z", name: "CERO Z", age: 18, system: "CERO" },
  // USK (organization 4)
  18: { code: "0", name: "USK 0", age: 0, system: "USK" },
  19: { code: "6", name: "USK 6", age: 6, system: "USK" },
  20: { code: "12", name: "USK 12", age: 12, system: "USK" },
  21: { code: "16", name: "USK 16", age: 16, system: "USK" },
  22: { code: "18", name: "USK 18", age: 18, system: "USK" },
  // GRAC (organization 5)
  23: { code: "ALL", name: "GRAC All", age: 0, system: "GRAC" },
  24: { code: "12", name: "GRAC 12", age: 12, system: "GRAC" },
  25: { code: "15", name: "GRAC 15", age: 15, system: "GRAC" },
  26: { code: "18", name: "GRAC 18", age: 18, system: "GRAC" },
  27: { code: "TEST", name: "GRAC Testing", age: null, system: "GRAC" },
  // IGDB lists both 26 ("19+", Korean age) and 40 ("18+"): the same adults-only rating.
  40: { code: "18", name: "GRAC 18", age: 18, system: "GRAC" },
  // CLASS_IND (organization 6)
  28: { code: "L", name: "CLASS_IND L", age: 0, system: "CLASS_IND" },
  29: { code: "10", name: "CLASS_IND 10", age: 10, system: "CLASS_IND" },
  30: { code: "12", name: "CLASS_IND 12", age: 12, system: "CLASS_IND" },
  31: { code: "14", name: "CLASS_IND 14", age: 14, system: "CLASS_IND" },
  32: { code: "16", name: "CLASS_IND 16", age: 16, system: "CLASS_IND" },
  33: { code: "18", name: "CLASS_IND 18", age: 18, system: "CLASS_IND" },
  // ACB (organization 7)
  34: { code: "G", name: "ACB G", age: 0, system: "ACB" },
  35: { code: "PG", name: "ACB PG", age: 0, system: "ACB" },
  36: { code: "M", name: "ACB M", age: 15, system: "ACB" },
  37: { code: "MA15", name: "ACB MA 15+", age: 15, system: "ACB" },
  38: { code: "R18", name: "ACB R 18+", age: 18, system: "ACB" },
  39: { code: "RC", name: "ACB RC", age: null, system: "ACB" },
};

export interface IGDBGame {
  id: number;
  name: string;
  slug: string;
  summary?: string;
  storyline?: string;
  first_release_date?: number; // Unix timestamp
  cover?: { image_id: string };
  screenshots?: Array<{ image_id: string }>;
  artworks?: Array<{ image_id: string }>;
  genres?: Array<{ id: number; name: string; slug: string }>;
  involved_companies?: Array<{
    company: { id: number; name: string; slug: string };
    developer: boolean;
    publisher: boolean;
  }>;
  aggregated_rating?: number;
  language_supports?: IGDBLanguageSupport[];
  age_ratings?: IGDBAgeRating[];
  game_type?: number; // 0=Main Game, 1=DLC Addon, 2=Expansion, 3=Standalone Expansion, 4=Bundle (replaces deprecated category)
  dlcs?: number[]; // IDs des DLC associés
  expansions?: number[]; // IDs des expansions associées
  bundles?: number[]; // IDs des bundles associés
  similar_games?: number[]; // IDs des jeux similaires
  /** Expanded `{ id, name, slug }` by getGameDetails; ids only in raw webhook payloads. */
  themes?: Array<number | IGDBNamedEntity>; // 42 = Erotic
  game_modes?: Array<number | IGDBNamedEntity>;
  player_perspectives?: Array<number | IGDBNamedEntity>;
  franchise?: number | IGDBNamedEntity;
  franchises?: Array<number | IGDBNamedEntity>;
  /** IGDB collections (game series), stored in `series`. */
  collections?: Array<number | IGDBNamedEntity>;
  keywords?: Array<number | IGDBNamedEntity>;
  game_engines?: Array<number | IGDBNamedEntity>;
  websites?: Array<number | IGDBWebsite>;
  multiplayer_modes?: Array<number | IGDBMultiplayerMode>;
  total_rating?: number;
  total_rating_count?: number;
  platforms?: Array<{ id: number; name: string }>;
  videos?: Array<{ video_id: string; name?: string }>;
}

/** `/websites` entry; `type` references `/website_types`. */
export interface IGDBWebsite {
  id?: number;
  url?: string;
  type?: number;
  trusted?: boolean;
}

/** `/multiplayer_modes` entry; `platform` is an IGDB platform id. */
export interface IGDBMultiplayerMode {
  id?: number;
  platform?: number | { id: number };
  campaigncoop?: boolean;
  dropin?: boolean;
  lancoop?: boolean;
  offlinecoop?: boolean;
  offlinecoopmax?: number;
  offlinemax?: number;
  onlinecoop?: boolean;
  onlinecoopmax?: number;
  onlinemax?: number;
  splitscreen?: boolean;
  splitscreenonline?: boolean;
}

/** Reference entity expanded with `field.id, field.name, field.slug`. */
export interface IGDBNamedEntity {
  id: number;
  name?: string;
  slug?: string;
}

/**
 * IGDB Character
 * See: https://api-docs.igdb.com/#character
 */
export interface IGDBCharacter {
  id: number;
  name: string;
  slug: string;
  description?: string;
  /** Non-deprecated — Reference ID expanded to { id, name } */
  character_gender?: { id: number; name: string };
  /** Non-deprecated — Reference ID expanded to { id, name } */
  character_species?: { id: number; name: string };
  /** Reference ID expanded to { image_id } via character_mug_shots */
  mug_shot?: { image_id: string };
  games?: number[];
  akas?: string[];
  url?: string;
  country_name?: string;
}

/** Gender and species of one IGDB character, as returned by `getCharacterTaxonomy`. */
export type IGDBCharacterTaxonomy = Pick<IGDBCharacter, "character_gender" | "character_species">;

export interface IGDBSearchResult {
  id: number;
  name: string;
  slug: string;
  cover_url?: string;
  release_year?: number;
  developer?: string;
}

export type IGDBImageSize =
  | "cover_small" // 90x128
  | "cover_big" // 264x374
  | "screenshot_big" // 889x500
  | "1080p" // 1920x1080
  | "720p"; // 1280x720

/**
 * IGDB Time To Beat data
 * Times are in seconds
 */
export interface IGDBTimeToBeat {
  game_id: number;
  hastily: number | null; // Main story (quick playthrough)
  normally: number | null; // Main + extras
  completely: number | null; // 100% completion
  count: number; // Number of submissions
}

/**
 * IGDB Game Version
 * Represents a version/edition of a game (e.g., Collector's Edition, Deluxe, GOTY)
 * Versions are linked to a parent game via version_parent field
 */
export interface IGDBGameVersion {
  id: number;
  name: string;
  slug: string;
  version_title: string | null;
  summary?: string;
  cover?: { image_id: string };
}

/**
 * IGDB DLC/Extension details
 * Represents a DLC, expansion, or bundle fetched from IGDB
 */
export interface IGDBDlcExtension {
  id: number;
  name: string;
  slug: string;
  summary?: string;
  game_type?: number;
  first_release_date?: number;
  cover?: { image_id: string };
}
