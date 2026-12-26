import "server-only";
import { logger } from "@/lib/logger";
import type { UpdateGameInput } from "@/lib/validations/game";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

type GameMusicInput = UpdateGameInput["music"];

function hasMusicData(music: GameMusicInput) {
  return music?.composer || music?.spotify_embed_url || music?.youtube_video_url;
}

/** Reads the soundtrack row of a game; the table may not exist yet (best-effort). */
export async function loadGameMusic(supabase: AdminGamesClient, gameId: string) {
  try {
    const { data: musicData } = await (
      supabase.from("game_music") as ReturnType<typeof supabase.from>
    )
      .select("composer, spotify_embed_url, youtube_video_url")
      .eq("game_id", gameId)
      .single();
    return musicData ?? undefined;
  } catch {
    logger.warn("game_music table not available yet");
    return undefined;
  }
}

/** Inserts the soundtrack of a new game (non-critical). */
export async function insertGameMusic(
  supabase: AdminGamesClient,
  gameId: string,
  music: GameMusicInput
) {
  try {
    if (music && hasMusicData(music)) {
      const { error: musicError } = await (
        supabase.from("game_music") as ReturnType<typeof supabase.from>
      ).insert({
        game_id: gameId,
        composer: music.composer ?? null,
        spotify_embed_url: music.spotify_embed_url ?? null,
        youtube_video_url: music.youtube_video_url ?? null,
      } as Record<string, unknown>);

      if (musicError) {
        logger.warn("Failed to create music data", { error: musicError });
      }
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
  // Non-critical: the game_music table may not exist yet — never block the main save
  try {
    if (music === undefined) return;

    if (hasMusicData(music)) {
      const { error: musicError } = await (
        supabase.from("game_music") as ReturnType<typeof supabase.from>
      ).upsert(
        {
          game_id: gameId,
          composer: music.composer ?? null,
          spotify_embed_url: music.spotify_embed_url ?? null,
          youtube_video_url: music.youtube_video_url ?? null,
          updated_at: new Date().toISOString(),
        } as Record<string, unknown>,
        { onConflict: "game_id" }
      );

      if (musicError) {
        logger.warn("Error updating music", { error: musicError });
      }
    } else {
      const { error: deleteError } = await (
        supabase.from("game_music") as ReturnType<typeof supabase.from>
      )
        .delete()
        .eq("game_id", gameId);

      if (deleteError) {
        logger.warn("Error deleting music row", { error: deleteError });
      }
    }
  } catch (musicErr) {
    logger.warn("Music operation failed (non-critical)", { error: musicErr });
  }
}
