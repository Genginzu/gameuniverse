import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import type { SupabaseError } from "@/types/api";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DatabaseGameData = Record<string, any>;

const GAME_DETAIL_SELECT = `
        id,
        slug,
        igdb_id,
        last_synced_at,
        cover_image_url,
        background_image_url,
        background_color,
        accent_color,
        label_color,
        text_color,
        release_date,
        metascore,
        system_requirements,
        created_at,
        updated_at,
        game_translations(
          title,
          description,
          storyline,
          language_code
        ),
        game_genres(
          genres(
            id,
            slug,
            genre_translations(
              name,
              description,
              language_code
            )
          )
        ),
        game_companies(
          role,
          is_primary,
          companies(
            id,
            name,
            slug,
            website_url,
            company_translations(
              language_code,
              description
            )
          )
        ),
        game_screenshots(
          id,
          url,
          alt_text,
          caption,
          display_order,
          is_featured
        ),
        game_artwork(
          id,
          url,
          alt_text,
          caption,
          artwork_type,
          display_order,
          is_featured
        ),
        game_videos(
          id,
          title,
          description,
          url,
          thumbnail_url,
          video_type,
          duration_seconds,
          display_order,
          is_featured
        ),
        game_ratings(
          is_primary,
          assigned_date,
          ratings(
            code,
            display_name,
            minimum_age,
            color_hex,
            icon_url,
            rating_systems(
              name,
              code
            )
          ),
          game_rating_descriptors(
            content_descriptors(
              code,
              content_descriptor_translations(
                name,
                description
              )
            )
          )
        ),
        game_prices(
          price,
          currency,
          platform,
          is_available,
          last_updated,
          store_url,
          stores(
            name,
            logo_url,
            website_url
          )
        )
      `;

/**
 * Fetch game details by slug with all related data (except languages which may not exist).
 * Use left join on translations so games with only 'en' translations still appear for 'fr' locale.
 */
export async function fetchGameRowBySlug(
  supabase: SupabaseClient<Database>,
  gameSlug: string
): Promise<{ data: DatabaseGameData | null; error: SupabaseError | null }> {
  return (await supabase
    .from("games")
    .select(GAME_DETAIL_SELECT)
    .eq("slug", gameSlug)
    .single()) as { data: DatabaseGameData | null; error: SupabaseError | null };
}
