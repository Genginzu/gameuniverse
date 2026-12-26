import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { notifyGameUpdated, invalidateGameCache } from "@/lib/realtime-updates";
import { logger } from "@/lib/logger";
import { loadAdminGameMetadata } from "@/lib/services/adminGameMetadata";
import type { UpdateGameInput } from "@/lib/validations/game";
import { queryExistingGame } from "@/lib/services/admin-games/loadExistingGame";
import { updateGameRelations } from "@/lib/services/admin-games/updateGameRelations";
import { trackGameFieldOverrides } from "@/lib/services/admin-games/trackGameFieldOverrides";
import {
  notFoundFailure,
  succeed,
  type AdminGameResult,
} from "@/lib/services/admin-games/result";

/** Updates a game from a validated PUT payload, records field overrides, then notifies. */
export async function updateAdminGame(
  gameId: string,
  input: UpdateGameInput,
  userId: string
): Promise<AdminGameResult<{ message: string; gameId: string }>> {
  const supabase = await createRouteHandlerClient();

  // Metadata before the update, for field tracking (null = tables unavailable)
  const existingMetadata = input.metadata
    ? await loadAdminGameMetadata(supabase, gameId).catch((metadataError) => {
        logger.warn("Game metadata not available", { gameId, error: metadataError });
        return null;
      })
    : null;

  // Load current game data before updates (for field tracking comparison)
  const { data: existingGame, error: checkError } = await queryExistingGame(supabase, gameId);

  if (checkError || !existingGame) {
    return notFoundFailure("Game not found");
  }

  const failure = await updateGameRelations(supabase, gameId, input);
  if (failure) return failure;

  await trackGameFieldOverrides(supabase, gameId, userId, input, existingGame, existingMetadata);

  // Send real-time notification for successful update
  await notifyGameUpdated(gameId);
  await invalidateGameCache(gameId);

  return succeed({ message: "Game updated successfully", gameId });
}
