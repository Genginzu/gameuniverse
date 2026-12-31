import "server-only";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

/** Current game data before a PUT, compared with the payload for field tracking. */
export function queryExistingGame(supabase: AdminGamesClient, gameId: string) {
  return supabase
    .from("games")
    .select(
      `
        id, cover_image_url, background_image_url, release_date, metascore,
        playtime_hastily, playtime_normally, playtime_completely,
        game_translations(language_code, title, description, storyline),
        game_genres(genre_id),
        game_companies(company_id, role, is_primary),
        game_screenshots(url),
        game_artwork(url),
        game_ratings(rating_id, is_primary, game_rating_descriptors(content_descriptor_id)),
        game_versions(version_title, description),
        game_languages(language_code, has_audio, has_subtitles, has_interface),
        game_platforms(platform_id),
        game_videos(url, title)
      `
    )
    .eq("id", gameId)
    .single();
}

export type ExistingGameSnapshot = NonNullable<
  Awaited<ReturnType<typeof queryExistingGame>>["data"]
>;
