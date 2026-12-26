/** Fields of a game an admin edited by hand (`/api/admin/games/[id]/overrides`). */
import "server-only";
import { untypedTable } from "@/lib/utils/untypedTable";
import {
  errorFailure,
  succeed,
  type AdminGameResult,
  type AdminGamesClient,
} from "@/lib/services/admin-games/result";

export async function listGameFieldOverrides(
  supabase: AdminGamesClient,
  gameId: string
): Promise<AdminGameResult<{ overrides: unknown[] }>> {
  const { data, error } = await untypedTable(supabase, "game_field_overrides")
    .select("id, game_id, field_name, modified_by, modified_at")
    .eq("game_id", gameId);

  if (error) return errorFailure(`Failed to fetch overrides: ${error.message}`);
  return succeed({ overrides: (data ?? []) as unknown[] });
}
