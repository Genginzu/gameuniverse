import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { TablesInsert } from "@/lib/database.types";
import type {
  EsportTeam,
  EsportPlayer,
  EsportPlayerWithTeam,
  EsportTournament,
  EsportMatch,
  EsportMatchWithDetails,
} from "@/types/esport";

function paginate(page: number, limit: number): [number, number] {
  const from = (page - 1) * limit;
  return [from, from + limit - 1];
}

// ─── Teams ───────────────────────────────────────────────────────────

export async function getTeams(page: number, limit: number, search?: string) {
  const supabase = getSupabaseAdmin();
  let query = supabase.from("esport_teams").select("*", { count: "exact" });
  if (search) query = query.ilike("name", `%${search}%`);

  const [from, to] = paginate(page, limit);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return { teams: (data ?? []) as EsportTeam[], total: count ?? 0 };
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
  let query = supabase.from("esport_players").select("*, esport_teams(name)", { count: "exact" });
  if (search) query = query.ilike("name", `%${search}%`);

  const [from, to] = paginate(page, limit);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;

  const players = ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    ...row,
    team_name: (row.esport_teams as { name: string } | null)?.name ?? null,
    esport_teams: undefined,
  })) as unknown as EsportPlayerWithTeam[];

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
  let query = supabase.from("esport_tournaments").select("*", { count: "exact" });
  if (search) query = query.ilike("name", `%${search}%`);

  const [from, to] = paginate(page, limit);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;
  return { tournaments: (data ?? []) as EsportTournament[], total: count ?? 0 };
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

const MATCH_SELECT =
  "*, esport_tournaments(name), opponent1:esport_teams!opponent1_id(name), opponent2:esport_teams!opponent2_id(name)";

export async function getMatches(
  page: number,
  limit: number,
  search?: string,
  tournamentId?: string
) {
  const supabase = getSupabaseAdmin();
  let query = supabase.from("esport_matches").select(MATCH_SELECT, { count: "exact" });
  if (search) query = query.ilike("name", `%${search}%`);
  if (tournamentId) query = query.eq("tournament_id", tournamentId);

  const [from, to] = paginate(page, limit);
  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(from, to);
  if (error) throw error;

  const matches = ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    ...row,
    tournament_name: (row.esport_tournaments as { name: string } | null)?.name ?? null,
    opponent1_name: (row.opponent1 as { name: string } | null)?.name ?? null,
    opponent2_name: (row.opponent2 as { name: string } | null)?.name ?? null,
    esport_tournaments: undefined,
    opponent1: undefined,
    opponent2: undefined,
  })) as unknown as EsportMatchWithDetails[];

  return { matches, total: count ?? 0 };
}

export async function upsertMatch(matchData: TablesInsert<"esport_matches">) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.from("esport_matches").upsert(matchData).select().single();
  if (error) throw error;
  return data as EsportMatch;
}
