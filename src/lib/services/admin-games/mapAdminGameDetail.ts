import "server-only";
import type { AdminGameDetailRow } from "@/lib/services/admin-games/adminGameDetailQuery";

// Types for Supabase query results
interface AdminGameGenre {
  genre_id: string;
  genres?: {
    id: string;
    slug: string;
    genre_translations?: Array<{ name: string; language_code: string }>;
  };
}

interface AdminGameCompany {
  id: string;
  company_id: string;
  role: string;
  is_primary: boolean;
  companies?: {
    id: string;
    name: string;
    slug: string;
    description?: string;
    website_url?: string;
  };
}

interface AdminGamePrice {
  id: string;
  store_id: string;
  price: number;
  currency: string;
  platform: string;
  store_url?: string;
  is_available: boolean;
  last_updated?: string;
  stores?: {
    id: string;
    name: string;
    logo_url?: string;
    website_url?: string;
  };
}

interface AdminGameRating {
  id: string;
  rating_id: string;
  is_primary: boolean;
  assigned_date: string | null;
  game_rating_descriptors: Array<{ content_descriptor_id: string }>;
}

interface AdminGameVersion {
  id: string;
  igdb_id: number | null;
  version_title: string;
  description: string | null;
  cover_image_url: string | null;
  display_order: number | null;
  game_version_translations?: Array<{
    language_code: string;
    title: string;
    description: string | null;
  }>;
}

interface AdminGameLanguage {
  id: string;
  language_code: string;
  language_name: string;
  has_audio: boolean;
  has_subtitles: boolean;
  has_interface: boolean;
}

interface AdminGamePlatform {
  platform_id: string;
  platforms: {
    id: string;
    slug: string;
    platform_translations: Array<{ name: string; language_code: string }>;
  } | null;
}

function mapGenres(game: AdminGameDetailRow) {
  return (
    (game.game_genres as unknown as AdminGameGenre[] | undefined)?.map((gg) => ({
      genre_id: gg.genre_id,
      genre: {
        id: gg.genres?.id,
        slug: gg.genres?.slug,
        name: gg.genres?.genre_translations?.[0]?.name || "Unknown",
      },
    })) || []
  );
}

function mapCompanies(game: AdminGameDetailRow) {
  return (
    (game.game_companies as unknown as AdminGameCompany[] | undefined)?.map((gc) => ({
      id: gc.id,
      company_id: gc.company_id,
      role: gc.role,
      is_primary: gc.is_primary,
      company: {
        id: gc.companies?.id,
        name: gc.companies?.name,
        slug: gc.companies?.slug,
        website_url: gc.companies?.website_url,
      },
    })) || []
  );
}

function mapPlatforms(game: AdminGameDetailRow) {
  return (
    (game.game_platforms as unknown as AdminGamePlatform[] | undefined)?.map((gp) => ({
      platform_id: gp.platform_id,
      platform: {
        id: gp.platforms?.id,
        slug: gp.platforms?.slug,
        name: gp.platforms?.platform_translations?.[0]?.name || gp.platforms?.slug || "Unknown",
      },
    })) || []
  );
}

/** Transforms the detail row into the admin edit form shape. */
export function mapAdminGameDetail(game: AdminGameDetailRow): Record<string, unknown> {
  return {
    id: game.id,
    slug: game.slug,
    igdb_id: game.igdb_id ?? null,
    cover_image_url: game.cover_image_url,
    background_image_url: game.background_image_url,
    background_color: game.background_color ?? null,
    accent_color: game.accent_color ?? null,
    label_color: game.label_color ?? null,
    text_color: game.text_color ?? null,
    release_date: game.release_date,
    metascore: game.metascore,
    playtime_hastily: game.playtime_hastily ?? null,
    playtime_normally: game.playtime_normally ?? null,
    playtime_completely: game.playtime_completely ?? null,
    system_requirements: game.system_requirements,
    created_at: game.created_at,
    updated_at: game.updated_at,
    is_esport: game.is_esport ?? false,
    translations: game.game_translations || [],
    genres: mapGenres(game),
    companies: mapCompanies(game),
    screenshots: game.game_screenshots || [],
    artwork: game.game_artwork || [],
    videos: game.game_videos || [],
    prices:
      (game.game_prices as unknown as AdminGamePrice[] | undefined)?.map((gp) => ({
        ...gp,
        store: gp.stores,
      })) || [],
    game_ratings:
      (game.game_ratings as AdminGameRating[] | undefined)?.map((gr) => ({
        rating_id: gr.rating_id,
        is_primary: gr.is_primary ?? false,
        content_descriptors: (gr.game_rating_descriptors ?? []).map((d) => d.content_descriptor_id),
      })) || [],
    versions:
      (game.game_versions as AdminGameVersion[] | undefined)?.map((v) => ({
        ...v,
        translations: v.game_version_translations ?? [],
      })) ?? [],
    languages: (game.game_languages as AdminGameLanguage[] | undefined) ?? [],
    game_platforms: mapPlatforms(game),
  };
}
