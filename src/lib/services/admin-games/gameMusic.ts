import "server-only";
import { logger } from "@/lib/logger";
import type { UpdateGameInput } from "@/lib/validations/game";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

type GameMusicInput = UpdateGameInput["music"];

function hasMusicData(music: GameMusicInput) {
  return music?.composer || music?.spotify_embed_url || music?.youtube_video_url;
}

function toMusicRow(gameId: string, music: NonNullable<GameMusicInput>) {
  return {
    game_id: gameId,
    composer: music.composer ?? null,
    spotify_embed_url: music.spotify_embed_url ?? null,
    youtube_video_url: music.youtube_video_url ?? null,
  };
}

/**
 * Reads the soundtrack row of a game (best-effort). `loaded` is false when the
 * read failed (not when the game simply has no music), so the edit form knows
 * it must not save the music back.
 */
export async function loadGameMusic(supabase: AdminGamesClient, gameId: string) {
  try {
    const { data: musicData, error } = await supabase
      .from("game_music")
      .select("composer, spotify_embed_url, youtube_video_url")
      .eq("game_id", gameId)
      .maybeSingle();
    if (error) {
      logger.warn("Failed to load game music", { gameId, error });
      return { loaded: false, music: undefined };
    }
    return { loaded: true, music: musicData ?? undefined };
  } catch {
    logger.warn("game_music table not available yet");
    return { loaded: false, music: undefined };
  }
}

/** Inserts the soundtrack of a new game (non-critical). */
export async function insertGameMusic(
  supabase: AdminGamesClient,
  gameId: string,
  music: GameMusicInput
) {
  try {
    if (!music || !hasMusicData(music)) return;

    const { error: musicError } = await supabase
      .from("game_music")
      .insert(toMusicRow(gameId, music));

    if (musicError) {
      logger.warn("Failed to create music data", { error: musicError });
    }
  } catch (musicErr) {
    logger.warn("Music insert failed (non-critical)", { error: musicErr });
  }
}

/** Upserts the soundtrack of a game, or deletes the row when every field is empty. */
export async function saveGameMusic(
  supabase: AdminGamesClient,
  gameId: string,
  music: GameMusicInput
) {
  // Non-critical: never block the main save
  try {
    if (music === undefined) return;

    if (music && hasMusicData(music)) {
      const { error: musicError } = await supabase
        .from("game_music")
        .upsert(
          { ...toMusicRow(gameId, music), updated_at: new Date().toISOString() },
          { onConflict: "game_id" }
        );

      if (musicError) {
        logger.warn("Error updating music", { error: musicError });
      }
      return;
    }

    const { error: deleteError } = await supabase.from("game_music").delete().eq("game_id", gameId);

    if (deleteError) {
      logger.warn("Error deleting music row", { error: deleteError });
    }
  } catch (musicErr) {
    logger.warn("Music operation failed (non-critical)", { error: musicErr });
  }
}
