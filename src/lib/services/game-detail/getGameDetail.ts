import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { fetchGameDetailMetadata, fetchRelatedGameCards } from "@/lib/services/gameDetailMetadata";
import type { RelatedGameCard } from "@/types/game-metadata";

import {
  mapGameCompanies,
  mapGameGenres,
  mapGamePricing,
  pickGameTranslation,
} from "./gameDetailCatalog";
import {
  fetchGameLanguages,
  fetchGameMusic,
  fetchGamePlaytime,
  fetchGameVersions,
  mapGameLanguages,
  mapGameMusic,
  mapGamePlaytime,
  mapGameVersions,
} from "./gameDetailExtras";
import { mapGameMedia } from "./gameDetailMedia";
import { fetchGameRowBySlug } from "./gameDetailQuery";
import { mapGameRatings } from "./gameDetailRatings";
import {
  fetchGameDlcExtensions,
  fetchGamePlatforms,
  fetchLocalGameSlugs,
  fetchSimilarGameRows,
  mapDlcExtensions,
  mapSimilarGames,
} from "./gameDetailRelatedContent";

export type GameDetailResult =
  | { status: "ok"; game: Record<string, unknown> }
  | { status: "not_found" }
  | { status: "error" };

/** Game page payload of `GET /api/games/[slug]`, read through the caller's Supabase client. */
export async function getGameDetail(
  supabase: SupabaseClient<Database>,
  gameSlug: string,
  locale: string
): Promise<GameDetailResult> {
  const { data: game, error } = await fetchGameRowBySlug(supabase, gameSlug);

  if (error) {
    logger.error("Error fetching game details by slug", { error });
    if (error.code === "PGRST116") return { status: "not_found" };
    return { status: "error" };
  }

  if (!game) return { status: "not_found" };

  const gameLanguages = await fetchGameLanguages(supabase, game.id);
  const gamePlaytime = await fetchGamePlaytime(supabase, game.id);
  const gameMusic = await fetchGameMusic(supabase, game.id);
  const gameVersions = await fetchGameVersions(supabase, game.id);
  const gameDlcExtensions = await fetchGameDlcExtensions(supabase, game.id);
  const localGameMap = await fetchLocalGameSlugs(supabase, gameDlcExtensions);
  const gameSimilarGames = await fetchSimilarGameRows(supabase, game.id);

  // Resolve similar game details for those that exist locally, and load the
  // IGDB metadata (themes, franchises, websites…) in parallel.
  const similarIds = gameSimilarGames
    .map((sg) => sg.similar_game_id)
    .filter((id): id is string => id !== null);
  const [similarGameDetailsMap, metadata] = await Promise.all([
    fetchRelatedGameCards(supabase, similarIds, locale).catch(() => {
      logger.warn("Failed to resolve similar game details");
      return new Map<string, RelatedGameCard>();
    }),
    fetchGameDetailMetadata(supabase, game.id, locale),
  ]);

  const gamePlatforms = await fetchGamePlatforms(supabase, game.id, locale);

  // Transform the data to match the expected format
  const translation = pickGameTranslation(game, locale);
  const genres = mapGameGenres(game, locale);
  const { companies, primaryDeveloper, primaryPublisher } = mapGameCompanies(game, locale);
  const media = mapGameMedia(game);
  const { ageRating, ageRatings } = mapGameRatings(game, locale);
  const pricing = mapGamePricing(game);
  const languages = mapGameLanguages(gameLanguages);
  const playtime = mapGamePlaytime(gamePlaytime);
  const versions = mapGameVersions(gameVersions, locale);
  const dlcExtensions = mapDlcExtensions(gameDlcExtensions, localGameMap);

  return {
    status: "ok",
    game: {
      id: game.id,
      slug: game.slug,
      igdbId: game.igdb_id ?? undefined,
      lastSyncedAt: game.last_synced_at ?? undefined,
      title: translation?.title || "Untitled",
      description: translation?.description,
      storyline: translation?.storyline ?? undefined,
      releaseDate: game.release_date,
      releaseYear: game.release_date ? new Date(game.release_date).getFullYear() : null,
      metascore: game.metascore,
      backgroundColor: game.background_color,
      accentColor: game.accent_color,
      labelColor: game.label_color,
      textColor: game.text_color,
      systemRequirements: game.system_requirements,
      genres,
      companies,
      developer: primaryDeveloper?.name || "Unknown",
      publisher: primaryPublisher?.name || "Unknown",
      media,
      ageRating,
      ageRatings,
      pricing,
      languages,
      playtime,
      music: mapGameMusic(gameMusic),
      versions,
      dlcExtensions,
      similarGames: mapSimilarGames(gameSimilarGames, similarGameDetailsMap),
      platforms: gamePlatforms,
      metadata,
      createdAt: game.created_at,
      updatedAt: game.updated_at,
    },
  };
}
