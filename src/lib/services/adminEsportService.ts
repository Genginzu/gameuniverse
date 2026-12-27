import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { TablesInsert } from "@/lib/database.types";
import type {
  EsportTeam,
  EsportPlayer,
  EsportTournament,
  EsportMatch,
  AdminEsportTeamRow,
  AdminEsportPlayerRow,
  AdminEsportTournamentRow,
  AdminEsportMatchRow,
} from "@/types/esport";

function paginate(page: number, limit: number): [number, number] {
  const from = (page - 1) * limit;
  return [from, from + limit - 1];
}

// Lists select only what the admin tables display (no streams JSON, slugs, timestamps).
// "estimated": exact under PostgREST's max-rows, planner estimate above (no full COUNT(*)).
const TEAM_LIST_COLUMNS = "id, pandascore_id, name, acronym, image_url, location, game";
const PLAYER_LIST_COLUMNS = "id, name, nationality, image_url, role, game, esport_teams(name)";
const TOURNAMENT_LIST_COLUMNS = "id, name, begin_at, end_at, prizepool, tier, league_name, game";
const MATCH_LIST_COLUMNS =
  "id, name, status, begin_at, opponent1_score, opponent2_score, esport_tournaments(name), opponent1:esport_teams!opponent1_id(name), opponent2:esport_teams!opponent2_id(name)";

type NamedRelation = { name: string } | null;

// ─── Teams ───────────────────────────────────────────────────────────

export async function getTeams(page: number, limit: number, search?: string) {
  const supabase = getSupabaseAdmin();
  let query = supabase.from("esport_teams").select(TEAM_LIST_COLUMNS, { count: "estimated" });
  if (search) query = query.ilike("name", `%${search}%`);

  const [from, to] = paginate(page, limit);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return { teams: (data ?? []) as AdminEsportTeamRow[], total: count ?? 0 };
}

export async function upsertTeam(teamData: TablesInsert<"esport_teams">) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("esport_teams").upsert(teamData).select().single();
  if (error) throw error;
  return data as EsportTeam;
}

// ─── Players ─────────────────────────────────────────────────────────

export async function getPlayers(page: number, limit: number, search?: string) {
  const supabase = getSupabaseAdmin();
  let query = supabase.from("esport_players").select(PLAYER_LIST_COLUMNS, { count: "estimated" });
  if (search) query = query.ilike("name", `%${search}%`);

  const [from, to] = paginate(page, limit);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;

  const players: AdminEsportPlayerRow[] = (data ?? []).map(({ esport_teams, ...row }) => ({
    ...row,
    team_name: (esport_teams as NamedRelation)?.name ?? null,
  }));

  return { players, total: count ?? 0 };
}

export async function upsertPlayer(playerData: TablesInsert<"esport_players">) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("esport_players")
    .upsert(playerData)
    .select()
    .single();
  if (error) throw error;
  return data as EsportPlayer;
}

// ─── Tournaments ─────────────────────────────────────────────────────

export async function getTournaments(page: number, limit: number, search?: string) {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("esport_tournaments")
    .select(TOURNAMENT_LIST_COLUMNS, { count: "estimated" });
  if (search) query = query.ilike("name", `%${search}%`);

  const [from, to] = paginate(page, limit);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return { tournaments: (data ?? []) as AdminEsportTournamentRow[], total: count ?? 0 };
}

export async function upsertTournament(tournamentData: TablesInsert<"esport_tournaments">) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("esport_tournaments")
    .upsert(tournamentData)
    .select()
    .single();
  if (error) throw error;
  return data as EsportTournament;
}

// ─── Matches ─────────────────────────────────────────────────────────

export async function getMatches(
  page: number,
  limit: number,
  search?: string,
  tournamentId?: string
) {
  const supabase = getSupabaseAdmin();
  let query = supabase.from("esport_matches").select(MATCH_LIST_COLUMNS, { count: "estimated" });
  if (search) query = query.ilike("name", `%${search}%`);
  if (tournamentId) query = query.eq("tournament_id", tournamentId);

  const [from, to] = paginate(page, limit);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;

  const matches: AdminEsportMatchRow[] = (data ?? []).map(
    ({ esport_tournaments, opponent1, opponent2, ...row }) => ({
      ...row,
      tournament_name: (esport_tournaments as NamedRelation)?.name ?? null,
      opponent1_name: (opponent1 as NamedRelation)?.name ?? null,
      opponent2_name: (opponent2 as NamedRelation)?.name ?? null,
    })
  );

  return { matches, total: count ?? 0 };
}

export async function upsertMatch(matchData: TablesInsert<"esport_matches">) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("esport_matches").upsert(matchData).select().single();
  if (error) throw error;
  return data as EsportMatch;
}
