/** Upcoming releases of `GET /api/games/upcoming` (month, genre and platform filters). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { calculateOffset } from "@/lib/api-utils";
import { logger } from "@/lib/logger";
import { transformGames } from "@/lib/services/gameListingHelpers";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { GameRowWithRelations } from "@/types/supabase-queries";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

const GAME_SELECT = `
  id, slug, igdb_id, cover_image_url, background_image_url, background_color,
  release_date, metascore, created_at,
  game_translations(language_code, title, description),
  game_genres(genres(genre_translations(language_code, name))),
  game_companies(role, is_primary, companies(name)),
  game_platforms(platforms(slug, platform_translations(language_code, name)))
`;

const FACETS = {
  genre: { refTable: "genres", linkTable: "game_genres", refColumn: "genre_id" },
  platform: { refTable: "platforms", linkTable: "game_platforms", refColumn: "platform_id" },
} as const;

export interface UpcomingGamesParams {
  locale: string;
  page: number;
  limit: number;
  genre: string;
  platform: string;
  month: string;
}

export type UpcomingGamesResult =
  | { status: "ok"; body: Record<string, unknown> }
  | { status: "error" };

/** Games linked to the slug; null when the slug matches nothing (the filter is then ignored). */
async function gameIdsForSlug(supabase: Client, facet: keyof typeof FACETS, slug: string) {
  const { refTable, linkTable, refColumn } = FACETS[facet];
  const { data: refs } = await untypedTable(supabase, refTable).select("id").eq("slug", slug);
  if (!refs || refs.length === 0) return null;
  const { data: links } = await untypedTable(supabase, linkTable)
    .select("game_id")
    .in(
      refColumn,
      refs.map((r: { id: string }) => r.id)
    );
  return (links ?? []).map((g: { game_id: string }) => g.game_id) as string[];
}

function monthBounds(month: string) {
  const [year, monthIndex] = month.split("-").map((part) => parseInt(part));
  const end = new Date(year, monthIndex, 0).toISOString().split("T")[0];
  return { start: `${month}-01`, end };
}

export async function listUpcomingGames(
  supabase: Client,
  params: UpcomingGamesParams
): Promise<UpcomingGamesResult> {
  const { page, limit } = params;
  const offset = calculateOffset(page, limit);
  const empty = { games: [], pagination: { currentPage: page, totalPages: 0, totalCount: 0 } };

  let query = untypedTable(supabase, "games")
    .select(GAME_SELECT, { count: "exact" })
    .gt("release_date", new Date().toISOString().split("T")[0])
    .not("release_date", "is", null);

  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const { start, end } = monthBounds(params.month);
    query = query.gte("release_date", start).lte("release_date", end);
  }

  for (const facet of ["genre", "platform"] as const) {
    if (!params[facet]) continue;
    const gameIds = await gameIdsForSlug(supabase, facet, params[facet]);
    if (gameIds === null) continue;
    if (gameIds.length === 0) return { status: "ok", body: empty };
    query = query.in("id", gameIds);
  }

  const { data, count, error } = await query
    .order("release_date", { ascending: true })
    .range(offset, offset + limit - 1);
  if (error) {
    logger.error("Error fetching upcoming games", { error });
    return { status: "error" };
  }

  const totalCount = count ?? 0;
  return {
    status: "ok",
    body: {
      games: transformGames((data ?? []) as unknown as GameRowWithRelations[], params.locale, []),
      pagination: { currentPage: page, totalPages: Math.ceil(totalCount / limit), totalCount },
    },
  };
}
