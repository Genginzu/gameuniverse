import "server-only";
import { logger } from "@/lib/logger";
import { upsertFieldOverrides, type SupabaseClientLike } from "@/lib/utils/field-tracking";
import { detectChangedFields } from "@/lib/services/igdb-fields/registry";
import type { CurrentGameData } from "@/types/admin-games";
import type { AdminGameFormData } from "@/lib/validations/admin-game-form";
import type { UpdateGameInput } from "@/lib/validations/game";
import type { loadAdminGameMetadata } from "@/lib/services/adminGameMetadata";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";
import type { ExistingGameSnapshot } from "@/lib/services/admin-games/loadExistingGame";

type ExistingMetadata = Awaited<ReturnType<typeof loadAdminGameMetadata>> | null;

function buildCurrentGameData(
  existingGame: ExistingGameSnapshot,
  existingMetadata: ExistingMetadata
) {
  return {
    cover_image_url: existingGame.cover_image_url,
    background_image_url: existingGame.background_image_url,
    release_date: existingGame.release_date,
    metascore: existingGame.metascore,
    playtime_hastily: existingGame.playtime_hastily,
    playtime_normally: existingGame.playtime_normally,
    playtime_completely: existingGame.playtime_completely,
    translations: existingGame.game_translations ?? [],
    genres: existingGame.game_genres ?? [],
    companies: existingGame.game_companies ?? [],
    screenshots: existingGame.game_screenshots ?? [],
    artwork: existingGame.game_artwork ?? [],
    age_ratings:
      (
        existingGame.game_ratings as
          | Array<{
              rating_id: string;
              is_primary: boolean;
              game_rating_descriptors: Array<{ content_descriptor_id: string }>;
            }>
          | undefined
      )?.map((r) => ({
        rating_id: r.rating_id,
        is_primary: r.is_primary ?? false,
        content_descriptors: (r.game_rating_descriptors ?? []).map((d) => d.content_descriptor_id),
      })) ?? [],
    versions: existingGame.game_versions ?? [],
    languages: existingGame.game_languages ?? [],
    game_platforms: existingGame.game_platforms ?? [],
    videos: existingGame.game_videos ?? [],
    ...(existingMetadata ?? {}),
  };
}

/**
 * Field tracking: detect manual changes and record overrides.
 * Non-critical — errors are logged and never fail the update.
 */
export async function trackGameFieldOverrides(
  supabase: AdminGamesClient,
  gameId: string,
  userId: string,
  input: UpdateGameInput,
  existingGame: ExistingGameSnapshot,
  existingMetadata: ExistingMetadata
) {
  const { game, translations, genres, companies, screenshots, artwork } = input;
  const { age_ratings, versions, languages, game_platforms, videos, prices, metadata } = input;
  try {
    const currentGameData = buildCurrentGameData(existingGame, existingMetadata);

    // Build AdminGameFormData-compatible object from validated PUT data.
    // Cast needed because DB types are wider (e.g. role: string vs "developer"|"publisher").
    const submittedFormData = {
      slug: game?.slug ?? "",
      cover_image_url: game?.cover_image_url ?? "",
      background_image_url: game?.background_image_url ?? "",
      release_date: game?.release_date ?? "",
      metascore: game?.metascore ?? null,
      playtime_hastily: game?.playtime_hastily ?? null,
      playtime_normally: game?.playtime_normally ?? null,
      playtime_completely: game?.playtime_completely ?? null,
      translations: (translations ?? currentGameData.translations).map((t) => ({
        language_code: t.language_code ?? "",
        title: t.title ?? undefined,
        description: t.description ?? undefined,
        storyline: t.storyline ?? undefined,
      })),
      genres: genres ?? currentGameData.genres,
      companies: companies ?? currentGameData.companies,
      screenshots: screenshots ?? currentGameData.screenshots,
      artwork: artwork ?? currentGameData.artwork,
      age_ratings: age_ratings ?? currentGameData.age_ratings,
      versions: versions ?? currentGameData.versions,
      languages: languages ?? currentGameData.languages,
      game_platforms: game_platforms ?? currentGameData.game_platforms,
      videos: videos ?? currentGameData.videos,
      prices: prices ?? [],
      // Untouched metadata compares equal to itself (no override recorded).
      ...(existingMetadata ?? {}),
      ...(existingMetadata ? metadata : {}),
    } as AdminGameFormData;

    const changedFields = detectChangedFields(
      currentGameData as CurrentGameData,
      submittedFormData
    );

    if (changedFields.length > 0) {
      await upsertFieldOverrides(
        supabase as unknown as SupabaseClientLike,
        gameId,
        changedFields,
        userId
      );
    }
  } catch (trackingError) {
    logger.warn("Field tracking error (non-critical)", { error: trackingError });
  }
}
