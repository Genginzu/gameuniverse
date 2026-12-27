import { logger } from "@/lib/logger";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { EsportTeamFormerPlayer, EsportTeamTitle } from "@/types/esport";
import { TtlCache } from "./esport/ttlCache";
import {
  fetchMembershipMatchesPage,
  type MembershipPeriod,
} from "./esport/membershipMatches";
import { computeStatsForPeriods, type PlayerStats } from "./esport/playerStats";
import type { PlayerMatchesPage } from "./esportPlayerMatchesService";

const cache = new TtlCache(5 * 60 * 1000);
const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;
const MAX_TITLES = 20;
const MAX_FORMER_PLAYERS = 12;
/** A team "owns" all its matches: one period covering its whole existence. */
const WHOLE_HISTORY_START = "1970-01-01T00:00:00Z";

export type TeamStats = PlayerStats;

export async function resolveTeamLocalId(pandascoreId: number): Promise<string | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("esport_teams")
    .select("id")
    .eq("pandascore_id", pandascoreId)
    .limit(1);
  if (error) throw error;
  return ((data as { id: string }[] | null) ?? [])[0]?.id ?? null;
}

function wholeHistory(teamLocalId: string): MembershipPeriod[] {
  return [{ team_id: teamLocalId, started_at: WHOLE_HISTORY_START, ended_at: null }];
}

/** Record, win rate, titles, streak and opponents over all the team's matches. */
export async function getTeamStats(pandascoreId: number): Promise<TeamStats | null> {
  const cacheKey = `esport-team-stats:${pandascoreId}`;
  const cached = cache.get<TeamStats>(cacheKey);
  if (cached) return cached;

  try {
    const teamLocalId = await resolveTeamLocalId(pandascoreId);
    if (!teamLocalId) return null;
    const stats = await computeStatsForPeriods(wholeHistory(teamLocalId));
    cache.set(cacheKey, stats);
    return stats;
  } catch (error) {
    logger.error("Failed to fetch esport team stats", { error, pandascoreId });
    throw error;
  }
}

/** Paginated matches of the team, newest first, its own side highlighted. */
export async function getTeamRecentMatches(
  pandascoreId: number,
  page = 1,
  limit = DEFAULT_PAGE_SIZE
): Promise<PlayerMatchesPage> {
  const safePage = Math.max(1, page);
  const safeLimit = Math.min(MAX_PAGE_SIZE, Math.max(1, limit));
  const cacheKey = `esport-team-matches:${pandascoreId}:${safePage}:${safeLimit}`;
  const cached = cache.get<PlayerMatchesPage>(cacheKey);
  if (cached) return cached;

  try {
    const teamLocalId = await resolveTeamLocalId(pandascoreId);
    const periods = teamLocalId ? wholeHistory(teamLocalId) : [];
    const { matches, total } = await fetchMembershipMatchesPage(periods, safePage, safeLimit);
    const result: PlayerMatchesPage = { matches, total, page: safePage, limit: safeLimit };
    cache.set(cacheKey, result);
    return result;
  } catch (error) {
    logger.error("Failed to fetch esport team matches", { error, pandascoreId });
    throw error;
  }
}

interface TitleRow {
  id: string;
  name: string;
  league_name: string | null;
  serie_name: string | null;
  league_image_url: string | null;
  tier: string | null;
  prizepool: string | null;
  end_at: string | null;
}

/** Tournaments won by the team, most recent first. */
export async function getTeamTitles(teamLocalId: string): Promise<EsportTeamTitle[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("esport_tournaments")
    .select("id, name, league_name, serie_name, league_image_url, tier, prizepool, end_at")
    .eq("winner_id", teamLocalId)
    .order("end_at", { ascending: false, nullsFirst: false })
    .limit(MAX_TITLES);
  if (error) throw error;
  return ((data as TitleRow[] | null) ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    leagueName: row.league_name,
    serieName: row.serie_name,
    leagueImageUrl: row.league_image_url,
    tier: row.tier,
    prizepool: row.prizepool,
    endAt: row.end_at,
  }));
}

interface FormerMembershipRow {
  started_at: string;
  ended_at: string;
  esport_players: {
    pandascore_id: number | null;
    name: string;
    image_url: string | null;
    role: string | null;
    nationality: string | null;
  } | null;
}

/**
 * Players who left the team, most recent departure first, one entry per
 * player and excluding the current roster.
 */
export async function getTeamFormerPlayers(
  teamLocalId: string,
  currentRosterIds: number[]
): Promise<EsportTeamFormerPlayer[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("esport_player_team_history")
    .select(
      "started_at, ended_at, esport_players(pandascore_id, name, image_url, role, nationality)"
    )
    .eq("team_id", teamLocalId)
    .not("ended_at", "is", null)
    .order("ended_at", { ascending: false });
  if (error) throw error;

  const seen = new Set(currentRosterIds);
  const former: EsportTeamFormerPlayer[] = [];
  for (const row of (data as unknown as FormerMembershipRow[] | null) ?? []) {
    const player = row.esport_players;
    if (!player || player.pandascore_id === null || seen.has(player.pandascore_id)) continue;
    seen.add(player.pandascore_id);
    former.push({
      id: player.pandascore_id,
      name: player.name,
      imageUrl: player.image_url,
      role: player.role,
      nationality: player.nationality,
      startedAt: row.started_at,
      endedAt: row.ended_at,
    });
    if (former.length >= MAX_FORMER_PLAYERS) break;
  }
  return former;
}
