import "server-only";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

type RowError = { message: string; code?: string } | null;

/** Inserts rows linked to a game; returns the insert error, if any. */
export async function insertGameRows(
  supabase: AdminGamesClient,
  table: string,
  gameId: string,
  rows: readonly object[]
): Promise<RowError> {
  const rowsWithGameId = rows.map((row) => ({ ...row, game_id: gameId }));
  const { error } = await untypedTable(supabase, table).insert(rowsWithGameId);
  return error;
}

/** Deletes every row of a game in `table`, then inserts the submitted rows (if any). */
export async function replaceGameRows(
  supabase: AdminGamesClient,
  table: string,
  gameId: string,
  rows: readonly object[]
): Promise<RowError> {
  await untypedTable(supabase, table).delete().eq("game_id", gameId);
  if (rows.length === 0) return null;
  return insertGameRows(supabase, table, gameId, rows);
}
