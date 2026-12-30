import type { AdminGameFormData } from "@/lib/validations/admin-game-form";
import { METADATA_DEFAULTS } from "@/lib/utils/game-api-transform";

/** Blank admin game form, with one empty translation in `languageCode`. */
export function emptyGameFormData(languageCode: string): AdminGameFormData {
  return {
    slug: "",
    translations: [{ language_code: languageCode, title: "", description: "" }],
    cover_image_url: "",
    background_image_url: "",
    background_color: "",
    accent_color: "",
    label_color: "",
    text_color: "",
    release_date: "",
    metascore: "",
    playtime_hastily: "",
    playtime_normally: "",
    playtime_completely: "",
    screenshots: [],
    artwork: [],
    age_ratings: [],
    versions: [],
    languages: [],
    prices: [],
    genres: [],
    companies: [],
    videos: [],
    music_composer: "",
    music_spotify_embed_url: "",
    music_youtube_video_url: "",
    game_platforms: [],
    is_esport: false,
    ...METADATA_DEFAULTS,
  };
}

/** A copy of a game's form data for a new game: the slug is regenerated from the title on save. */
export function toDuplicateFormData(source: AdminGameFormData): AdminGameFormData {
  return { ...source, slug: "" };
}
