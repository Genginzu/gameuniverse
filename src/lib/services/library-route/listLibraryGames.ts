import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import type { LibraryQueryParams } from "@/lib/utils/libraryQueryParams";

import { mapLibraryEntries } from "./libraryEntryTransform";

const LIBRARY_SELECT = `
        id,
        game_id,
        status,
        added_at,
        play_time_hours,
        rating,
        notes,
        games (
          id,
          slug,
          release_date,
          metascore,
          cover_image_url,
          background_color,
          game_translations (
            title,
            description,
            language_code
          ),
          game_genres (
            genres (
              id,
              slug,
              genre_translations (
                name,
                language_code
              )
            )
          ),
          game_companies (
            role,
            is_primary,
            companies (
              name
            )
          ),
          game_prices (
            price,
            currency,
            is_available
          ),
          game_ratings (
            is_primary,
            ratings (
              display_name,
              minimum_age
            )
          ),
          game_artwork (
            url,
            artwork_type,
            is_featured
          )
        )
      `;

export type ListLibraryGamesResult =
  | { status: "ok"; games: ReturnType<typeof mapLibraryEntries> }
  | { status: "error" };

/** Library of `userId` with game details, newest first, optionally filtered and limited. */
export async function listLibraryGames(
  supabase: SupabaseClient<Database>,
  userId: string,
  { status, limit, locale }: LibraryQueryParams & { locale: string }
): Promise<ListLibraryGamesResult> {
  let libraryQuery = supabase.from("user_library").select(LIBRARY_SELECT).eq("user_id", userId);

  if (status) libraryQuery = libraryQuery.eq("status", status);

  const orderedQuery = libraryQuery.order("added_at", { ascending: false });
  const { data: libraryGames, error } = await (limit ? orderedQuery.limit(limit) : orderedQuery);

  if (error) {
    // PGRST205 = table not found (migration not applied yet)
    if (error.code === "PGRST205") {
      logger.warn("user_library table not found - migration not applied yet");
      return { status: "ok", games: [] };
    }
    logger.error("Error fetching user library", { error });
    return { status: "error" };
  }

  return { status: "ok", games: mapLibraryEntries(libraryGames, locale) };
}
