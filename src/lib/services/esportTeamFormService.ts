import { logger } from "@/lib/logger";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import type { EsportTeamFormResult } from "@/types/esport";

export const TEAM_FORM_LENGTH = 5;

/** Keeps each `.or(... in ...)` filter well under PostgREST URL limits. */
const TEAM_IDS_PER_QUERY = 40;
const MATCHES_PER_QUERY = 600;

export interface FinishedMatchRow {
  opponent1_id: string | null;
  opponent2_id: string | null;
  winner_id: string | null;
}

function resultFor(teamId: string, row: FinishedMatchRow): EsportTeamFormResult {
  if (!row.winner_id) return "draw";
  return row.winner_id === teamId ? "win" : "loss";
}

/**
 * Build each team's latest results from finished matches sorted newest first.
 * Teams without any match are absent from the returned map.
 */
export function buildRecentForm(
  rows: FinishedMatchRow[],
  teamIds: string[],
  length = TEAM_FORM_LENGTH
): Map<string, EsportTeamFormResult[]> {
  const wanted = new Set(teamIds);
  const form = new Map<string, EsportTeamFormResult[]>();

  for (const row of rows) {
    for (const teamId of [row.opponent1_id, row.opponent2_id]) {
      if (!teamId || !wanted.has(teamId)) continue;
      const results = form.get(teamId) ?? [];
      if (results.length >= length) continue;
      results.push(resultFor(teamId, row));
      form.set(teamId, results);
    }
  }
  return form;
}

async function fetchFinishedMatches(teamIds: string[]): Promise<FinishedMatchRow[]> {
  const ids = teamIds.join(",");
  const { data, error } = await getSupabaseAdmin()
    .from("esport_matches")
    .select("opponent1_id, opponent2_id, winner_id")
    .eq("status", "finished")
    .or(`opponent1_id.in.(${ids}),opponent2_id.in.(${ids})`)
    .order("begin_at", { ascending: false, nullsFirst: false })
    .limit(MATCHES_PER_QUERY);
  if (error) throw error;
  return (data as FinishedMatchRow[] | null) ?? [];
}

/**
 * Latest results per local team id. Failures are logged and yield an empty
 * map: the form is a listing extra and must not break the page.
 */
export async function getRecentFormByTeam(
  teamIds: string[]
): Promise<Map<string, EsportTeamFormResult[]>> {
  if (teamIds.length === 0) return new Map();

  try {
    const chunks: string[][] = [];
    for (let i = 0; i < teamIds.length; i += TEAM_IDS_PER_QUERY) {
      chunks.push(teamIds.slice(i, i + TEAM_IDS_PER_QUERY));
    }
    const chunkRows = await Promise.all(chunks.map(fetchFinishedMatches));
    const merged = new Map<string, EsportTeamFormResult[]>();
    chunks.forEach((chunk, index) => {
      for (const [teamId, results] of buildRecentForm(chunkRows[index], chunk)) {
        merged.set(teamId, results);
      }
    });
    return merged;
  } catch (error) {
    logger.error("Failed to fetch esport team recent form", { error });
    return new Map();
  }
}
