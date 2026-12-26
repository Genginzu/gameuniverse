/** Games listing of `GET /api/games` through the `get_games_listing` RPC. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { calculateOffset, parseArrayParam, parsePaginationParams } from "@/lib/api-utils";
import { logger } from "@/lib/logger";
import { resolveGameIdFilters } from "@/lib/services/gameFilterResolvers";
import { buildEmptyGamesResponse, buildPaginationMeta } from "@/lib/services/gameListingHelpers";
import { parseGameListingSort } from "@/types/game";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

interface ListingGameRow {
  id: string;
  slug: string;
  igdb_id: number | null;
  cover_image_url: string | null;
  background_image_url: string | null;
  background_color: string | null;
  release_date: string | null;
  metascore: number | null;
  created_at: string;
  title: string;
  description: string | null;
  genres: Array<{ name: string }>;
  developer: string;
  is_esport: boolean;
  publisher: string;
}

export type GamesListingParams = ReturnType<typeof parseGamesListingParams>;

export type GamesListingResult =
  | { status: "ok"; body: Record<string, unknown> }
  | { status: "error"; message: string };

export function parseGamesListingParams(searchParams: URLSearchParams) {
  const search = searchParams.get("search") || "";
  const esportParam = searchParams.get("esport");
  return {
    search,
    genres: parseArrayParam(searchParams.get("genres")),
    platforms: parseArrayParam(searchParams.get("platforms")),
    metadataFilters: {
      themes: parseArrayParam(searchParams.get("themes")),
      gameModes: parseArrayParam(searchParams.get("gameModes")),
      perspectives: parseArrayParam(searchParams.get("perspectives")),
      engines: parseArrayParam(searchParams.get("engines")),
      franchises: parseArrayParam(searchParams.get("franchises")),
    },
    ...parsePaginationParams(searchParams, { maxLimit: search.trim() ? 10000 : undefined }),
    locale: searchParams.get("locale") || "fr",
    inLibrary: searchParams.get("inLibrary") === "true",
    fields: parseArrayParam(searchParams.get("fields")),
    sort: parseGameListingSort(searchParams.get("sort")),
    esport: esportParam === "true" ? true : esportParam === "false" ? false : null,
  };
}

function toListItem(game: ListingGameRow, withDescription: boolean) {
  return {
    id: game.id,
    slug: game.slug,
    igdbId: game.igdb_id,
    title: game.title,
    description: withDescription ? game.description : undefined,
    coverImage: game.cover_image_url,
    backgroundImage: game.background_image_url,
    backgroundColor: game.background_color,
    releaseDate: game.release_date,
    releaseYear: game.release_date ? new Date(game.release_date).getFullYear() : null,
    genres: game.genres || [],
    developer: game.developer,
    publisher: game.publisher,
    metascore: game.metascore,
    createdAt: game.created_at,
    isEsport: game.is_esport,
  };
}

/** `userId` is required when `params.inLibrary` is set (the caller checks it). */
export async function listGames(
  supabase: Client,
  params: GamesListingParams,
  userId: string | null
): Promise<GamesListingResult> {
  const { search, genres, platforms, metadataFilters, page, limit, locale, inLibrary, sort } =
    params;
  const offset = calculateOffset(page, limit);
  const filters = { search, genres, platforms, ...metadataFilters, locale, inLibrary, sort };

  const { gameIds, error: filterError } = await resolveGameIdFilters(supabase, {
    search,
    genres,
    platforms,
    ...metadataFilters,
  });
  if (filterError) return { status: "error", message: filterError };
  if (gameIds !== null && gameIds.length === 0) {
    return { status: "ok", body: buildEmptyGamesResponse(page, limit, offset, filters) };
  }

  const withDescription = params.fields.includes("description");
  const { data: rpcResult, error } = await supabase.rpc("get_games_listing", {
    p_locale: locale,
    p_limit: limit,
    p_offset: offset,
    p_game_ids: gameIds,
    p_in_library: inLibrary,
    p_user_id: userId,
    p_include_description: withDescription,
    p_sort_by: sort,
    p_esport: params.esport,
  });
  if (error) {
    logger.error("Error fetching games", { error });
    return { status: "error", message: "Failed to fetch games" };
  }

  const { games: rawGames, totalCount } = rpcResult as {
    games: ListingGameRow[];
    totalCount: number;
  };
  return {
    status: "ok",
    body: {
      games: (rawGames || []).map((game) => toListItem(game, withDescription)),
      pagination: buildPaginationMeta(totalCount || 0, page, limit, offset),
      filters,
    },
  };
}
