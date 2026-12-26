import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { RelatedGameCard } from "@/types/game-metadata";

type Client = SupabaseClient<Database>;

interface GameDlcExtensionRow {
  id: string;
  igdb_id: number;
  name: string;
  slug: string | null;
  summary: string | null;
  category: string;
  cover_image_url: string | null;
  release_date: string | null;
}

interface SimilarGameRow {
  similar_igdb_id: number;
  similar_game_id: string | null;
  display_order: number;
}

/** Fetch DLC/extensions (Requirements 6.1, 6.2, 7.5). */
export async function fetchGameDlcExtensions(supabase: Client, gameId: string) {
  let gameDlcExtensions: GameDlcExtensionRow[] = [];

  try {
    const { data: dlcData } = await supabase
      .from("game_dlc_extensions")
      .select("id, igdb_id, name, slug, summary, category, cover_image_url, release_date")
      .eq("game_id", gameId)
      .order("category", { ascending: true })
      .order("release_date", { ascending: true, nullsFirst: false });

    if (dlcData) {
      gameDlcExtensions = dlcData;
    }
  } catch {
    // Table may not exist yet, ignore error
    logger.warn("game_dlc_extensions table not available yet");
  }

  return gameDlcExtensions;
}

/** Resolve local game slugs for DLC/extensions that are also imported games. */
export async function fetchLocalGameSlugs(
  supabase: Client,
  gameDlcExtensions: GameDlcExtensionRow[]
) {
  let localGameMap = new Map<number, string>();
  try {
    if (gameDlcExtensions.length > 0) {
      const igdbIds = gameDlcExtensions.map((d) => d.igdb_id);
      const { data: localGames } = await supabase
        .from("games")
        .select("igdb_id, slug")
        .in("igdb_id", igdbIds);

      localGameMap = new Map(
        localGames
          ?.filter((g): g is typeof g & { igdb_id: number } => g.igdb_id !== null)
          .map((g) => [g.igdb_id, g.slug]) ?? []
      );
    }
  } catch {
    // Non-critical, continue without local game links
    logger.warn("Failed to resolve local game slugs for DLC extensions");
  }
  return localGameMap;
}

/** Fetch similar games. */
export async function fetchSimilarGameRows(supabase: Client, gameId: string) {
  let gameSimilarGames: SimilarGameRow[] = [];

  try {
    const { data: similarData } = await untypedTable(supabase, "game_similar_games")
      .select("similar_igdb_id, similar_game_id, display_order")
      .eq("game_id", gameId)
      .order("display_order", { ascending: true });

    if (similarData) {
      gameSimilarGames = similarData;
    }
  } catch {
    logger.warn("game_similar_games table not available yet");
  }

  return gameSimilarGames;
}

/** Fetch platforms for this game. */
export async function fetchGamePlatforms(supabase: Client, gameId: string, locale: string) {
  let gamePlatforms: Array<{
    id: string;
    slug: string;
    name: string;
    abbreviation: string | null;
    iconUrl: string | null;
  }> = [];

  try {
    const { data: gpData } = await supabase
      .from("game_platforms")
      .select("platform_id")
      .eq("game_id", gameId);

    if (gpData && gpData.length > 0) {
      const platformIds = gpData.map((gp: { platform_id: string }) => gp.platform_id);
      const { data: platformData } = await supabase
        .from("platforms")
        .select(
          `
            id,
            slug,
            icon_url,
            platform_translations(
              name,
              abbreviation,
              language_code
            )
          `
        )
        .in("id", platformIds);

      if (platformData) {
        gamePlatforms = platformData.map(
          (p: {
            id: string;
            slug: string;
            icon_url: string | null;
            platform_translations: Array<{
              name: string;
              abbreviation: string | null;
              language_code: string;
            }>;
          }) => {
            const translations = p.platform_translations ?? [];
            const t =
              translations.find((tr) => tr.language_code === locale) ||
              translations.find((tr) => tr.language_code === "en") ||
              translations[0];
            return {
              id: p.id,
              slug: p.slug,
              name: t?.name || p.slug,
              abbreviation: t?.abbreviation || null,
              iconUrl: p.icon_url,
            };
          }
        );
      }
    }
  } catch {
    logger.warn("game_platforms table not available yet");
  }

  return gamePlatforms;
}

/** Process DLC/extensions - map to GameDlcExtension format (Requirements 6.1, 6.2, 7.5). */
export function mapDlcExtensions(
  gameDlcExtensions: GameDlcExtensionRow[],
  localGameMap: Map<number, string>
) {
  return gameDlcExtensions.map((d) => ({
    id: d.id,
    igdbId: d.igdb_id,
    name: d.name,
    slug: d.slug,
    summary: d.summary,
    category: d.category,
    coverImageUrl: d.cover_image_url,
    releaseDate: d.release_date,
    gameSlug: localGameMap.get(d.igdb_id) ?? null,
  }));
}

export function mapSimilarGames(
  gameSimilarGames: SimilarGameRow[],
  similarGameDetailsMap: Map<string, RelatedGameCard>
) {
  return gameSimilarGames.map((sg) => ({
    igdbId: sg.similar_igdb_id,
    game: sg.similar_game_id ? (similarGameDetailsMap.get(sg.similar_game_id) ?? null) : null,
  }));
}
