/** Payload of the landing page (`GET /api/home`): game rails, previews, showcase and stats. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { transformGames } from "@/lib/services/gameListingHelpers";
import {
  fetchHomeStats,
  fetchPopularCharacters,
  fetchRecentReviews,
} from "@/lib/services/homeLandingService";
import {
  HOME_GAME_SELECT,
  fetchShowcaseCharacters,
  fetchShowcaseGames,
} from "@/lib/services/homeShowcaseQueries";

function currentMonthBounds(now = new Date()) {
  const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split("T")[0];
  return { start, end };
}

export async function getHomeFeed(supabase: SupabaseClient<Database>, locale: string) {
  const month = currentMonthBounds();

  const [
    trending,
    upcoming,
    popularCharacters,
    recentReviews,
    showcaseGames,
    showcaseCharacters,
    stats,
  ] = await Promise.all([
    supabase
      .from("games")
      .select(HOME_GAME_SELECT)
      .gt("trending_score", 0)
      .order("trending_score", { ascending: false })
      .limit(6),
    // Most anticipated first (trending_score includes the IGDB "want to
    // play" bonus of upcoming games), then by release date.
    supabase
      .from("games")
      .select(HOME_GAME_SELECT)
      .gte("release_date", month.start)
      .lte("release_date", month.end)
      .order("trending_score", { ascending: false, nullsFirst: false })
      .order("release_date", { ascending: true })
      .limit(12),
    fetchPopularCharacters(supabase, locale),
    fetchRecentReviews(supabase, locale),
    fetchShowcaseGames(supabase, locale),
    fetchShowcaseCharacters(supabase, locale),
    fetchHomeStats(supabase),
  ]);

  if (trending.error || upcoming.error) {
    logger.warn("Home API game query failed", {
      trendingError: trending.error?.message,
      upcomingError: upcoming.error?.message,
    });
  }

  return {
    trending: transformGames(trending.data ?? [], locale, []),
    upcoming: transformGames(upcoming.data ?? [], locale, []),
    popularCharacters,
    recentReviews,
    showcaseGames,
    showcaseCharacters,
    stats,
  };
}
