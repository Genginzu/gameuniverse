import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { notifyGameDeleted, verifyGameDeletionConsistency } from "@/lib/realtime-updates";
import { revalidateGamePages } from "@/lib/isr/revalidatePages";
import { logger } from "@/lib/logger";
import {
  GAME_DELETION_AUDIT_SELECT,
  relatedDataCounts as countRelatedData,
} from "@/lib/services/admin-games/deletionAudit";
import {
  errorFailure,
  notFoundFailure,
  succeed,
  type AdminGameResult,
} from "@/lib/services/admin-games/result";

/** Deletes a game (CASCADE cleans related data), verifies consistency, then notifies. */
export async function deleteAdminGame(gameId: string): Promise<AdminGameResult<object>> {
  const supabase = await createRouteHandlerClient();

  // Check if game exists and get complete information for cleanup verification
  const { data: existingGame, error: checkError } = await supabase
    .from("games")
    .select(GAME_DELETION_AUDIT_SELECT)
    .eq("id", gameId)
    .single();

  if (checkError || !existingGame) {
    return notFoundFailure("Game not found");
  }

  // Log what will be deleted for audit purposes
  const relatedDataCounts = countRelatedData(existingGame);

  logger.warn("Deleting game with related data", {
    slug: existingGame.slug,
    gameId,
    relatedDataCounts,
  });

  // Perform the deletion (CASCADE will handle all related data)
  const { error: deleteError } = await supabase.from("games").delete().eq("id", gameId);

  if (deleteError) {
    logger.error("Error deleting game", { error: deleteError });
    return errorFailure("Failed to delete game");
  }

  // Verify complete deletion using the consistency check function
  const consistencyCheck = await verifyGameDeletionConsistency([gameId], supabase);

  if (!consistencyCheck.isConsistent) {
    logger.warn("Deletion consistency issues detected", {
      gameId,
      inconsistencies: consistencyCheck.inconsistencies,
    });
  }

  // Send real-time notification for successful deletion
  await notifyGameDeleted(gameId, existingGame.slug);
  revalidateGamePages([existingGame.slug]);

  return succeed({
    message: "Game deleted successfully with complete cleanup",
    gameId,
    slug: existingGame.slug,
    deletionSummary: {
      relatedDataCounts,
      consistencyCheck,
      timestamp: new Date().toISOString(),
    },
  });
}
