/** Game rails of `GET /api/games/trending` (trending, most viewed, popular, best rated, recent). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { transformGames } from "@/lib/services/gameListingHelpers";

const GAME_SELECT = `
  id, slug, igdb_id, cover_image_url, background_image_url, background_color,
  release_date, metascore, created_at, view_count, popularity_score,
  game_translations(language_code, title, description),
  game_genres(genres(genre_translations(language_code, name))),
  game_companies(role, is_primary, companies(name))
`;

export async function getTrendingGameRails(
  supabase: SupabaseClient<Database>,
  locale: string,
  limit: number
) {
  const games = () => supabase.from("games").select(GAME_SELECT);

  // Descending orders use NULLS LAST to match the column indexes
  // (idx_games_hybrid_popularity, idx_games_metascore_desc): otherwise
  // PostgREST computes the embeds for every matching game before sorting.
  // Rows are already filtered to non-null values, so results are unchanged.
  const [trendingNow, mostViewed, mostPopular, bestRated, recentlyAdded] = await Promise.all([
    games().gt("trending_score", 0).order("trending_score", { ascending: false }).limit(limit),
    games()
      .not("view_count", "is", null)
      .gt("view_count", 0)
      .order("view_count", { ascending: false })
      .limit(limit),
    games()
      .not("hybrid_popularity_score", "is", null)
      .gt("hybrid_popularity_score", 0)
      .order("hybrid_popularity_score", { ascending: false, nullsFirst: false })
      .limit(limit),
    games()
      .not("metascore", "is", null)
      .gt("metascore", 0)
      .order("metascore", { ascending: false, nullsFirst: false })
      .limit(limit),
    games().order("created_at", { ascending: false }).limit(limit),
  ]);

  return {
    trendingNow: transformGames(trendingNow.data ?? [], locale, []),
    mostViewed: transformGames(mostViewed.data ?? [], locale, []),
    mostPopular: transformGames(mostPopular.data ?? [], locale, []),
    bestRated: transformGames(bestRated.data ?? [], locale, []),
    recentlyAdded: transformGames(recentlyAdded.data ?? [], locale, []),
  };
}
