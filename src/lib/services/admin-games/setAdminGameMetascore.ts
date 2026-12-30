import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { invalidateGameCache } from "@/lib/realtime-updates";
import { logger } from "@/lib/logger";
import { upsertFieldOverrides, type SupabaseClientLike } from "@/lib/utils/field-tracking";
import {
  errorFailure,
  notFoundFailure,
  succeed,
  type AdminGameResult,
} from "@/lib/services/admin-games/result";

/** A manual score, or `tbd`: no Metacritic score now or later. */
export type ManualMetascore = { metascore: number; tbd: false } | { metascore: null; tbd: true };

/**
 * Sets the metascore of one game by hand. The field is recorded as overridden
 * so the IGDB and Metacritic syncs keep the manual value.
 */
export async function setAdminGameMetascore(
  gameId: string,
  input: ManualMetascore,
  userId: string
): Promise<AdminGameResult<{ gameId: string } & ManualMetascore>> {
  const supabase = await createRouteHandlerClient();

  const { data, error } = await supabase
    .from("games")
    .update({
      metascore: input.metascore,
      metascore_tbd: input.tbd,
      updated_at: new Date().toISOString(),
    })
    .eq("id", gameId)
    .select("id");

  if (error) {
    logger.error("Error updating game metascore", { error, gameId });
    return errorFailure("Failed to update metascore");
  }
  if (!data || data.length === 0) return notFoundFailure("Game not found");

  try {
    await upsertFieldOverrides(
      supabase as unknown as SupabaseClientLike,
      gameId,
      ["metascore"],
      userId
    );
  } catch (trackingError) {
    logger.warn("Field tracking error (non-critical)", { error: trackingError, gameId });
  }

  await invalidateGameCache(gameId);

  return succeed({ gameId, ...input });
}
