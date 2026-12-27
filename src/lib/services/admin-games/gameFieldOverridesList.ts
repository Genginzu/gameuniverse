/** Fields of a game an admin edited by hand (`/api/admin/games/[id]/overrides`). */
import "server-only";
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
  const { data, error } = await supabase
    .from("game_field_overrides")
    .select("id, game_id, field_name, modified_by, modified_at")
    .eq("game_id", gameId);

  if (error) return errorFailure(`Failed to fetch overrides: ${error.message}`);
  return succeed({ overrides: (data ?? []) as unknown[] });
}
