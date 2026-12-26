import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";

type Client = SupabaseClient<Database>;

interface GameLanguageRow {
  language_code: string;
  language_name: string;
  native_name: string | null;
  has_audio: boolean;
  has_subtitles: boolean;
  has_interface: boolean;
}

interface GamePlaytimeRow {
  playtime_hastily: number | null;
  playtime_normally: number | null;
  playtime_completely: number | null;
  playtime_updated_at: string | null;
}

interface GameMusicRow {
  composer: string | null;
  spotify_embed_url: string | null;
  youtube_video_url: string | null;
}

interface GameVersionRow {
  id: string;
  igdb_id: number | null;
  version_title: string;
  description: string | null;
  cover_image_url: string | null;
  game_version_translations?: Array<{
    language_code: string;
    title: string;
    description: string | null;
  }>;
}

/** Fetch languages separately (table may not exist yet). */
export async function fetchGameLanguages(supabase: Client, gameId: string) {
  let gameLanguages: GameLanguageRow[] = [];

  try {
    const { data: langData } = await supabase
      .from("game_languages")
      .select("language_code, language_name, has_audio, has_subtitles, has_interface")
      .eq("game_id", gameId);

    if (langData && langData.length > 0) {
      // Fetch supported_languages to get native_name
      const codes = langData.map((l) => l.language_code);
      const { data: supportedLangs } = await supabase
        .from("supported_languages")
        .select("code, name, native_name")
        .in("code", codes);

      const supportedMap = new Map((supportedLangs ?? []).map((sl) => [sl.code, sl]));

      gameLanguages = langData.map((lang) => {
        const supported = supportedMap.get(lang.language_code);
        return {
          language_code: lang.language_code,
          language_name: supported?.name ?? lang.language_name,
          native_name: supported?.native_name ?? null,
          has_audio: lang.has_audio ?? false,
          has_subtitles: lang.has_subtitles ?? false,
          has_interface: lang.has_interface ?? false,
        };
      });
    }
  } catch {
    // Table may not exist yet, ignore error
    logger.warn("game_languages table not available yet");
  }

  return gameLanguages;
}

/** Fetch playtime separately (columns may not exist yet). */
export async function fetchGamePlaytime(supabase: Client, gameId: string) {
  let gamePlaytime: GamePlaytimeRow | null = null;

  try {
    const { data: playtimeData } = await supabase
      .from("games")
      .select("playtime_hastily, playtime_normally, playtime_completely, playtime_updated_at")
      .eq("id", gameId)
      .single();

    if (playtimeData) {
      gamePlaytime = {
        playtime_hastily: playtimeData.playtime_hastily ?? null,
        playtime_normally: playtimeData.playtime_normally ?? null,
        playtime_completely: playtimeData.playtime_completely ?? null,
        playtime_updated_at: playtimeData.playtime_updated_at ?? null,
      };
    }
  } catch {
    // Columns may not exist yet, ignore error
    logger.warn("playtime columns not available yet");
  }

  return gamePlaytime;
}

/** Fetch music/soundtrack info. */
export async function fetchGameMusic(supabase: Client, gameId: string) {
  let gameMusic: GameMusicRow | null = null;

  try {
    const { data: musicData } = await (
      supabase.from("game_music") as ReturnType<typeof supabase.from>
    )
      .select("composer, spotify_embed_url, youtube_video_url")
      .eq("game_id", gameId)
      .single();

    if (musicData) {
      gameMusic = musicData;
    }
  } catch {
    logger.warn("game_music table not available yet");
  }

  return gameMusic;
}

/** Fetch game versions (Requirements 5.1). */
export async function fetchGameVersions(supabase: Client, gameId: string) {
  let gameVersions: GameVersionRow[] = [];

  try {
    const { data: versionsData } = await supabase
      .from("game_versions")
      .select(
        "id, igdb_id, version_title, description, cover_image_url, game_version_translations(language_code, title, description)"
      )
      .eq("game_id", gameId)
      .order("display_order", { ascending: true });

    if (versionsData) {
      gameVersions = versionsData;
    }
  } catch {
    // Table may not exist yet, ignore error
    logger.warn("game_versions table not available yet");
  }

  return gameVersions;
}

/** Process languages from separate query. */
export function mapGameLanguages(gameLanguages: GameLanguageRow[]) {
  return gameLanguages.map((lang) => ({
    code: lang.language_code,
    name: lang.language_name,
    nativeName: lang.native_name,
    hasAudio: lang.has_audio || false,
    hasSubtitles: lang.has_subtitles || false,
    hasInterface: lang.has_interface || false,
  }));
}

/** Process playtime (may be null if columns don't exist or not yet fetched). */
export function mapGamePlaytime(gamePlaytime: GamePlaytimeRow | null) {
  return gamePlaytime &&
    (gamePlaytime.playtime_hastily ||
      gamePlaytime.playtime_normally ||
      gamePlaytime.playtime_completely)
    ? {
        hastily: gamePlaytime.playtime_hastily,
        normally: gamePlaytime.playtime_normally,
        completely: gamePlaytime.playtime_completely,
        lastUpdated: gamePlaytime.playtime_updated_at,
      }
    : null;
}

export function mapGameMusic(gameMusic: GameMusicRow | null) {
  return gameMusic
    ? {
        composer: gameMusic.composer ?? undefined,
        spotifyEmbedUrl: gameMusic.spotify_embed_url ?? undefined,
        youtubeVideoUrl: gameMusic.youtube_video_url ?? undefined,
      }
    : null;
}

/** Process versions - map to GameVersion format with locale-aware translations. */
export function mapGameVersions(gameVersions: GameVersionRow[], locale: string) {
  return gameVersions.map((v) => {
    const tr = v.game_version_translations?.find((t) => t.language_code === locale);
    const fallbackTr = v.game_version_translations?.find((t) => t.language_code === "fr");
    return {
      id: v.id,
      igdbId: v.igdb_id,
      title: tr?.title || fallbackTr?.title || v.version_title,
      description: tr?.description || fallbackTr?.description || v.description,
      coverImageUrl: v.cover_image_url,
    };
  });
}
