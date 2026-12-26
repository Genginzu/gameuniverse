/** Backlog of `GET /api/library/backlog`: owned, non-completed games with remaining time. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { BacklogGame } from "@/types/backlog";

import {
  sortBacklog,
  transformBacklogEntry,
  type BacklogEntryRow,
} from "./backlogEntryTransform";

type Client = SupabaseClient<Database>;

// Statuses excluded from the backlog: a completed game is no longer "to play",
// a wished game is not owned yet.
const EXCLUDED_STATUSES = ["completed", "wishlist"];

const BACKLOG_SELECT = `
  id,
  game_id,
  status,
  added_at,
  play_time_hours,
  priority,
  backlog_position,
  games (
    id,
    slug,
    metascore,
    cover_image_url,
    background_color,
    playtime_hastily,
    playtime_normally,
    playtime_completely,
    game_translations ( title, language_code ),
    game_genres ( genres ( id, slug, genre_translations ( name, language_code ) ) ),
    game_companies ( role, is_primary, companies ( name ) ),
    game_platforms ( platforms ( id, platform_translations ( name, language_code ) ) )
  )
`;

interface SessionDurationRow {
  game_id: string;
  duration_minutes: number | null;
}

/**
 * Sums `game_sessions.duration_minutes` per game for a user and returns a
 * map of gameId → hours played. Degrades to an empty map when the table is
 * missing or the query fails (remaining time then equals the full estimate).
 */
async function fetchPlayedHoursByGame(
  supabase: Client,
  userId: string
): Promise<Map<string, number>> {
  const map = new Map<string, number>();

  const { data, error } = await untypedTable(supabase, "game_sessions")
    .select("game_id, duration_minutes")
    .eq("user_id", userId);

  if (error || !data) return map;

  for (const row of data as unknown as SessionDurationRow[]) {
    if (!row.game_id) continue;
    const minutes = row.duration_minutes ?? 0;
    map.set(row.game_id, (map.get(row.game_id) ?? 0) + minutes / 60);
  }
  return map;
}

/** The caller's backlog in manager order; null on a database error. */
export async function listBacklogGames(
  supabase: Client,
  userId: string
): Promise<BacklogGame[] | null> {
  const { data, error } = await untypedTable(supabase, "user_library")
    .select(BACKLOG_SELECT)
    .eq("user_id", userId)
    .not("status", "in", `(${EXCLUDED_STATUSES.join(",")})`);

  if (error) {
    // PGRST205 = table not found, 42703 = column not found (migration not applied yet)
    if (error.code === "PGRST205" || error.code === "42703") {
      logger.warn("backlog columns/table not found - migration not applied yet");
      return [];
    }
    logger.error("Error fetching backlog", { error });
    return null;
  }

  const entries = (data as unknown as BacklogEntryRow[]) ?? [];
  const playedHoursByGame = await fetchPlayedHoursByGame(supabase, userId);

  return entries
    .map((entry) => transformBacklogEntry(entry, playedHoursByGame))
    .filter((game): game is BacklogGame => game !== null)
    .sort(sortBacklog);
}
