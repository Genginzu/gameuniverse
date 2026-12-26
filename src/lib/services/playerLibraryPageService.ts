/** One page of a player's library for `/api/players/[id]/library`, newest additions first. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";

type Client = SupabaseClient<Database>;

interface LibraryGameJoin {
  id: string;
  slug: string;
  cover_image_url: string | null;
  game_translations: { title: string; language_code: string }[] | null;
}

export interface PlayerLibraryPageGame {
  id: string;
  gameId: string;
  slug: string;
  title: string;
  coverImage: string | null;
  status: string | null;
  playTimeHours: number;
  rating: number | null;
  addedAt: string | null;
}

export interface PlayerLibraryPage {
  games: PlayerLibraryPageGame[];
  pagination: {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    hasNextPage: boolean;
  };
}

const LIBRARY_COLUMNS = `
        id, game_id, status,
        play_time_hastily, play_time_normally, play_time_completely,
        rating, added_at,
        games(id, slug, cover_image_url, game_translations(title, language_code))
      `;

/** Returns null when the page query fails (logged). */
export async function fetchPlayerLibraryPage(
  supabase: Client,
  playerId: string,
  options: { page: number; limit: number; locale: string }
): Promise<PlayerLibraryPage | null> {
  const { page, limit, locale } = options;
  const offset = (page - 1) * limit;

  const { count: totalCount } = await supabase
    .from("user_library")
    .select("id", { count: "exact", head: true })
    .eq("user_id", playerId);

  const { data, error } = await supabase
    .from("user_library")
    .select(LIBRARY_COLUMNS)
    .eq("user_id", playerId)
    .order("added_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) {
    logger.error("Error fetching player library", { playerId, error });
    return null;
  }

  const games = (data || [])
    .map((entry): PlayerLibraryPageGame | null => {
      const game = entry.games as LibraryGameJoin | null;
      if (!game) return null;

      const translation =
        game.game_translations?.find((t) => t.language_code === locale) ||
        game.game_translations?.[0];

      return {
        id: entry.id,
        gameId: entry.game_id,
        slug: game.slug,
        title: translation?.title || "Unknown",
        coverImage: game.cover_image_url,
        status: entry.status,
        playTimeHours: Math.max(
          entry.play_time_completely || 0,
          entry.play_time_normally || 0,
          entry.play_time_hastily || 0
        ),
        rating: entry.rating,
        addedAt: entry.added_at,
      };
    })
    .filter((game): game is PlayerLibraryPageGame => game !== null);

  const total = totalCount ?? 0;
  const totalPages = Math.ceil(total / limit);

  return {
    games,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount: total,
      hasNextPage: page < totalPages,
    },
  };
}
