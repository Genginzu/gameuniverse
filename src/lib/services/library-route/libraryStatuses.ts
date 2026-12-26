/** Library membership of many games at once, and library totals of the caller. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { toLibraryStatus } from "@/lib/validations/library";
import type { LibraryStatus } from "@/types/library";

type Client = SupabaseClient<Database>;

export interface LibraryBatchStatuses {
  statuses: Record<string, boolean>;
  libraryStatuses?: Record<string, LibraryStatus>;
}

export interface LibraryStats {
  totalGames: number;
  ownedGames: number;
  completedGames: number;
  totalPlayTime: number;
  averageRating: number | null;
}

const EMPTY_STATS: LibraryStats = {
  totalGames: 0,
  ownedGames: 0,
  completedGames: 0,
  totalPlayTime: 0,
  averageRating: null,
};

/**
 * gameId → inLibrary, plus the library status of owned games. A missing table
 * yields `{ statuses: {} }`; null on any other database error.
 */
export async function getLibraryBatchStatuses(
  supabase: Client,
  userId: string,
  gameIds: string[]
): Promise<LibraryBatchStatuses | null> {
  const { data, error } = await supabase
    .from("user_library")
    .select("game_id, status")
    .eq("user_id", userId)
    .in("game_id", gameIds);

  if (error) {
    if (error.code === "PGRST205") {
      logger.warn("user_library table not found - migration not applied yet");
      return { statuses: {} };
    }
    logger.error("Error batch checking library status", { error });
    return null;
  }

  const inLibrarySet = new Set(data?.map((row) => row.game_id) ?? []);
  const statuses: Record<string, boolean> = {};
  for (const id of gameIds) {
    statuses[id] = inLibrarySet.has(id);
  }
  const libraryStatuses: Record<string, LibraryStatus> = {};
  for (const row of data ?? []) {
    const status = toLibraryStatus(row.status);
    if (status) libraryStatuses[row.game_id] = status;
  }
  return { statuses, libraryStatuses };
}

/** Totals from `get_user_library_stats`; zeros when the function is missing, null on error. */
export async function getLibraryStats(
  supabase: Client,
  userId: string
): Promise<LibraryStats | null> {
  const { data: stats, error } = await supabase.rpc("get_user_library_stats", {
    user_uuid: userId,
  });

  if (error) {
    // PGRST205 = table/function not found (migration not applied yet)
    if (error.code === "PGRST205" || error.code === "42883") {
      logger.warn("user_library table/function not found - migration not applied yet");
      return EMPTY_STATS;
    }
    logger.error("Error fetching library stats", { error });
    return null;
  }

  // The function returns an array with one object
  const row = stats?.[0];
  if (!row) return EMPTY_STATS;
  return {
    totalGames: row.total_games,
    ownedGames: row.owned_games,
    completedGames: row.completed_games,
    totalPlayTime: row.total_play_time,
    averageRating: row.average_rating,
  };
}
