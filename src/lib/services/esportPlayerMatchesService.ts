import { logger } from "@/lib/logger";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { TtlCache } from "./esport/ttlCache";
import { resolvePlayerLocalId } from "./esport/resolvePlayer";
import {
  fetchMembershipMatchesPage,
  type MembershipPeriod,
  type PlayerMatch,
} from "./esport/membershipMatches";

export { buildMembershipFilter, type PlayerMatch } from "./esport/membershipMatches";

const cache = new TtlCache(5 * 60 * 1000);
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

export interface PlayerMatchesPage {
  matches: PlayerMatch[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Paginated list of matches the player participated in, attributed via the
 * team membership periods (`esport_player_team_history`). A match is
 * included when one of its opponents is a team the player was on **at the
 * time of the match**.
 *
 * @param pandascoreId Player's PandaScore numeric ID.
 * @param page 1-based page index (default 1).
 * @param limit Page size (default 10, capped at 50).
 */
export async function getPlayerRecentMatches(
  pandascoreId: number,
  page = 1,
  limit = DEFAULT_PAGE_SIZE
): Promise<PlayerMatchesPage> {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, limit));
  const cacheKey = `esport-player-matches:${pandascoreId}:${safePage}:${safeLimit}`;
  const cached = cache.get<PlayerMatchesPage>(cacheKey);
  if (cached) return cached;

  try {
    const playerLocalId = await resolvePlayerLocalId(pandascoreId);
    let periods: MembershipPeriod[] = [];
    if (playerLocalId) {
      const { data, error } = await getSupabaseAdmin()
        .from("esport_player_team_history")
        .select("team_id, started_at, ended_at")
        .eq("player_id", playerLocalId);
      if (error) throw error;
      periods = (data as MembershipPeriod[] | null) ?? [];
    }

    const { matches, total } = await fetchMembershipMatchesPage(periods, safePage, safeLimit);
    const result: PlayerMatchesPage = { matches, total, page: safePage, limit: safeLimit };
    cache.set(cacheKey, result);
    return result;
  } catch (error) {
    logger.error("Failed to fetch player matches from DB", { error, pandascoreId });
    throw error;
  }
}