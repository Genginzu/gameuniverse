/** Esport matches of a calendar month with their teams (`GET /api/esport/calendar`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { untypedTable } from "@/lib/utils/untypedTable";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

interface CalendarTeam {
  name: string;
  acronym: string | null;
  image_url: string | null;
  pandascoreId: number | null;
}

const MATCH_COLUMNS =
  "id, pandascore_id, name, status, begin_at, game, opponent1_id, opponent2_id, opponent1_score, opponent2_score, winner_id, tournament_id";

/** `month` is `YYYY-MM`, already validated by the caller. */
function monthRange(month: string) {
  const [year, m] = month.split("-").map(Number);
  return { start: `${month}-01T00:00:00Z`, end: new Date(Date.UTC(year, m, 1)).toISOString() };
}

async function fetchTeamsMap(supabase: Client, teamIds: Set<string>) {
  if (teamIds.size === 0) return {};
  const { data: teams } = await untypedTable(supabase, "esport_teams")
    .select("id, name, acronym, image_url, pandascore_id")
    .in("id", [...teamIds]);
  if (!teams) return {};
  return Object.fromEntries(
    teams.map((t: Record<string, unknown>) => [
      t.id as string,
      {
        name: t.name as string,
        acronym: t.acronym as string | null,
        image_url: t.image_url as string | null,
        pandascoreId: t.pandascore_id as number | null,
      },
    ])
  ) as Record<string, CalendarTeam>;
}

export async function getCalendarMonthMatches(supabase: Client, month: string) {
  const { start, end } = monthRange(month);
  const { data: matches, error } = await untypedTable(supabase, "esport_matches")
    .select(MATCH_COLUMNS)
    .gte("begin_at", start)
    .lt("begin_at", end)
    .order("begin_at", { ascending: true });
  if (error) throw error;

  const teamIds = new Set<string>();
  for (const match of matches ?? []) {
    if (match.opponent1_id) teamIds.add(match.opponent1_id);
    if (match.opponent2_id) teamIds.add(match.opponent2_id);
  }
  const teamsMap = await fetchTeamsMap(supabase, teamIds);

  return (matches ?? []).map((m: Record<string, unknown>) => ({
    id: m.id,
    pandascoreId: m.pandascore_id,
    name: m.name,
    status: m.status,
    beginAt: m.begin_at,
    game: m.game,
    tournamentId: m.tournament_id,
    opponent1: m.opponent1_id ? (teamsMap[m.opponent1_id as string] ?? null) : null,
    opponent2: m.opponent2_id ? (teamsMap[m.opponent2_id as string] ?? null) : null,
    opponent1Score: m.opponent1_score ?? null,
    opponent2Score: m.opponent2_score ?? null,
    winnerId: m.winner_id,
  }));
}
