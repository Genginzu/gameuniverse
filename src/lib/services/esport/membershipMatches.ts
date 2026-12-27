/**
 * Paginated matches of the teams covered by a set of membership periods.
 * Shared by the player page (one period per team the player was on) and the
 * team page (one open-ended period for the team itself).
 */
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export interface PlayerMatch {
  id: number;
  name: string;
  status: string;
  beginAt: string | null;
  game: string;
  gameSlug: string;
  league: string;
  tournament: string;
  opponents: Array<{ id: number; name: string; imageUrl: string | null; score: number }>;
  winnerId: number | null;
  /** Local team UUID (DB) of the side to highlight (the player's team, or the team itself). */
  playerTeamId: string | null;
}

interface MatchRow {
  id: string;
  pandascore_id: number | null;
  name: string;
  status: string;
  begin_at: string | null;
  game: string;
  winner_id: string | null;
  opponent1_id: string | null;
  opponent1_score: number | null;
  opponent2_id: string | null;
  opponent2_score: number | null;
  esport_tournaments: { name: string | null; league_name: string | null } | null;
  opponent1: {
    id: string;
    name: string;
    image_url: string | null;
    pandascore_id: number | null;
  } | null;
  opponent2: {
    id: string;
    name: string;
    image_url: string | null;
    pandascore_id: number | null;
  } | null;
}

export interface MembershipPeriod {
  team_id: string;
  started_at: string;
  ended_at: string | null;
}

function teamPublicId(team: { pandascore_id: number | null } | null): number | null {
  if (!team || team.pandascore_id === null || team.pandascore_id === undefined) return null;
  return team.pandascore_id;
}

/**
 * Pick the team the player was on for this match, restricted to the
 * membership period that covers the match date. Returns the local team UUID
 * or null when no membership covers it.
 */
function playerTeamForMatch(row: MatchRow, periods: MembershipPeriod[]): string | null {
  const candidates = [row.opponent1?.id, row.opponent2?.id].filter(
    (id): id is string => typeof id === "string"
  );
  if (candidates.length === 0) return null;
  const matchDate = row.begin_at ? new Date(row.begin_at).getTime() : null;

  for (const teamId of candidates) {
    const cover = periods.find((p) => {
      if (p.team_id !== teamId) return false;
      if (matchDate === null) return true;
      const start = new Date(p.started_at).getTime();
      const end = p.ended_at ? new Date(p.ended_at).getTime() : Infinity;
      return matchDate >= start && matchDate <= end;
    });
    if (cover) return teamId;
  }
  return null;
}

/**
 * PostgREST `or` filter matching the rule of `playerTeamForMatch`: one of the
 * opponents is a team of the player and the match date falls inside that
 * membership period (undated matches are kept).
 */
export function buildMembershipFilter(periods: MembershipPeriod[]): string {
  return periods
    .flatMap((period) => {
      const dateRange = [`begin_at.gte."${period.started_at}"`];
      if (period.ended_at) dateRange.push(`begin_at.lte."${period.ended_at}"`);
      return ["opponent1_id", "opponent2_id"].flatMap((column) => [
        `and(${column}.eq.${period.team_id},${dateRange.join(",")})`,
        `and(${column}.eq.${period.team_id},begin_at.is.null)`,
      ]);
    })
    .join(",");
}

function mapMatch(row: MatchRow, playerTeamId: string): PlayerMatch | null {
  // We rely on PandaScore numeric IDs for stable links. A row without one
  // (rare admin-created entry) is filtered out from public listings.
  const matchId = row.pandascore_id;
  if (matchId === null || matchId === undefined) return null;

  const o1Id = teamPublicId(row.opponent1);
  const o2Id = teamPublicId(row.opponent2);

  const o1 =
    row.opponent1 && o1Id !== null
      ? {
          id: o1Id,
          name: row.opponent1.name,
          imageUrl: row.opponent1.image_url,
          score: row.opponent1_score ?? 0,
        }
      : null;
  const o2 =
    row.opponent2 && o2Id !== null
      ? {
          id: o2Id,
          name: row.opponent2.name,
          imageUrl: row.opponent2.image_url,
          score: row.opponent2_score ?? 0,
        }
      : null;

  let winnerPublicId: number | null = null;
  if (row.winner_id && row.opponent1?.id === row.winner_id) winnerPublicId = o1?.id ?? null;
  else if (row.winner_id && row.opponent2?.id === row.winner_id) winnerPublicId = o2?.id ?? null;

  return {
    id: matchId,
    name: row.name,
    status: row.status,
    beginAt: row.begin_at,
    game: row.game ?? "",
    gameSlug: (row.game ?? "").toLowerCase().replace(/\s+/g, "-"),
    league: row.esport_tournaments?.league_name ?? "",
    tournament: row.esport_tournaments?.name ?? "",
    opponents: [o1, o2].filter((o): o is NonNullable<typeof o> => o !== null),
    winnerId: winnerPublicId,
    playerTeamId,
  };
}

const MATCH_SELECT = `id, pandascore_id, name, status, begin_at, game, winner_id,
  opponent1_id, opponent1_score, opponent2_id, opponent2_score,
  esport_tournaments(name, league_name),
  opponent1:esport_teams!esport_matches_opponent1_id_fkey(id, name, image_url, pandascore_id),
  opponent2:esport_teams!esport_matches_opponent2_id_fkey(id, name, image_url, pandascore_id)`;

export interface MembershipMatchesPage {
  matches: PlayerMatch[];
  total: number;
}

/**
 * One page of matches played by the periods' teams inside those periods,
 * newest first. `total` counts the same filtered set.
 */
export async function fetchMembershipMatchesPage(
  periods: MembershipPeriod[],
  page: number,
  limit: number
): Promise<MembershipMatchesPage> {
  if (periods.length === 0) return { matches: [], total: 0 };
  const from = (page - 1) * limit;

  const { data, count, error } = await getSupabaseAdmin()
    .from("esport_matches")
    .select(MATCH_SELECT, { count: "exact" })
    .or(buildMembershipFilter(periods))
    .order("begin_at", { ascending: false, nullsFirst: false })
    .range(from, from + limit - 1);
  if (error) throw error;

  const matches: PlayerMatch[] = [];
  for (const row of (data as unknown as MatchRow[] | null) ?? []) {
    const highlightedTeamId = playerTeamForMatch(row, periods);
    if (!highlightedTeamId) continue;
    const match = mapMatch(row, highlightedTeamId);
    if (match) matches.push(match);
  }
  return { matches, total: count ?? matches.length };
}