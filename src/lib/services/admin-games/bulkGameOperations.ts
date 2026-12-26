import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import {
  notifyBulkOperation,
  invalidateGameCache,
  verifyGameDeletionConsistency,
} from "@/lib/realtime-updates";
import { revalidateGamePages } from "@/lib/isr/revalidatePages";
import { logger } from "@/lib/logger";
import type { BulkGameOperationInput } from "@/lib/validations/game";
import {
  GAME_DELETION_AUDIT_SELECT,
  relatedDataCounts,
} from "@/lib/services/admin-games/deletionAudit";
import {
  errorFailure,
  notFoundFailure,
  succeed,
  type AdminGameResult,
} from "@/lib/services/admin-games/result";

/** Bulk delete games with complete cleanup verification. */
export async function bulkDeleteGames(gameIds: string[]): Promise<AdminGameResult<object>> {
  const supabase = await createRouteHandlerClient();

  // First, get information about games to be deleted for audit
  const { data: gamesToDelete, error: fetchError } = await supabase
    .from("games")
    .select(GAME_DELETION_AUDIT_SELECT)
    .in("id", gameIds);

  if (fetchError) {
    logger.error("Error fetching games for deletion", { error: fetchError });
    return errorFailure("Failed to fetch games for deletion");
  }

  if (!gamesToDelete || gamesToDelete.length === 0) {
    return notFoundFailure("No games found for deletion");
  }

  // Log what will be deleted for audit purposes
  const deletionSummary = gamesToDelete.map((game) => ({
    id: game.id,
    slug: game.slug,
    relatedDataCounts: relatedDataCounts(game),
  }));

  logger.warn("Bulk deleting games", { count: gamesToDelete.length, deletionSummary });

  // Perform bulk deletion (CASCADE will handle all related data)
  const { error } = await supabase.from("games").delete().in("id", gameIds);

  if (error) {
    logger.error("Error bulk deleting games", { error });
    return errorFailure("Failed to delete games");
  }

  // Verify complete deletion using the consistency check function
  const consistencyCheck = await verifyGameDeletionConsistency(gameIds, supabase);

  if (!consistencyCheck.isConsistent) {
    logger.warn("Deletion consistency issues detected", {
      inconsistencies: consistencyCheck.inconsistencies,
    });
  }

  // Send real-time notification for bulk delete
  await notifyBulkOperation("delete", gameIds);
  revalidateGamePages(gamesToDelete.map((game) => game.slug));

  return succeed({
    message: `Successfully deleted ${gameIds.length} games with complete cleanup`,
    deletedIds: gameIds,
    deletionSummary,
    consistencyCheck,
    timestamp: new Date().toISOString(),
  });
}

/** Bulk update games with the same column values. */
export async function bulkUpdateGames(
  gameIds: string[],
  data: NonNullable<BulkGameOperationInput["data"]>
): Promise<AdminGameResult<object>> {
  const supabase = await createRouteHandlerClient();

  const { error } = await supabase
    .from("games")
    .update(data as Record<string, never>)
    .in("id", gameIds);

  if (error) {
    logger.error("Error bulk updating games", { error });
    return errorFailure("Failed to update games");
  }

  // Send real-time notification for bulk update
  await notifyBulkOperation("update", gameIds, data);
  await invalidateGameCache(gameIds);

  return succeed({
    message: `Successfully updated ${gameIds.length} games`,
    updatedIds: gameIds,
  });
}
