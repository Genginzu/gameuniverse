/**
 * Handler for `games update` webhook events.
 *
 * Empty local fields are filled from IGDB, fields IGDB leaves empty are kept,
 * and fields where IGDB would replace existing local data are left for an
 * admin: the event is then marked `needs_review` (« À vérifier »).
 *
 * The same handler is reused by the admin "apply manually" route via
 * the `force` flag: the admin's decision closes the review (event
 * `processed`), and forceFields lists the fields to overwrite.
 */

import { logger } from "../../_shared/logger.ts";
import { getSupabaseAdmin } from "../../_shared/supabase-admin.ts";
import { applyWebhookPayload } from "../../_shared/webhook-diff-applier.ts";
import { GameImportService } from "../../_shared/game-import-service.ts";
import { linkEventToGameId, saveEventFieldDiff, updateEventStatus } from "../lib/event-status.ts";

export interface HandleGameUpdateInput {
  eventId: string;
  gameId: string | null;
  igdbId: number;
  payload: Record<string, unknown>;
  /** Admin run: closes the review even if some fields still differ */
  force?: boolean;
  /** Field names to overwrite with the IGDB value */
  forceFields?: string[];
}

export async function handleGameUpdate(input: HandleGameUpdateInput): Promise<{
  success: boolean;
  error?: string;
  appliedFields?: string[];
  skippedFields?: string[];
}> {
  const { eventId, igdbId, payload, force = false, forceFields = [] } = input;
  let { gameId } = input;

  // No local game yet: auto-import. This protects against a race where an
  // `update` arrives for a game we haven't imported yet.
  if (!gameId) {
    await updateEventStatus(eventId, "processing");
    const importResult = await GameImportService.importFromIGDB(igdbId);
    if (!importResult.success || !importResult.gameId) {
      await updateEventStatus(eventId, "failed", importResult.error);
      return { success: false, error: importResult.error };
    }
    gameId = importResult.gameId;
    await linkEventToGameId(eventId, gameId);
    await updateEventStatus(eventId, "processed");
    return { success: true, appliedFields: ["auto-imported"], skippedFields: [] };
  }

  await updateEventStatus(eventId, "processing");

  const result = await applyWebhookPayload(getSupabaseAdmin(), {
    gameId,
    payload,
    forceFields: new Set(forceFields),
  });

  if (result.diff.length > 0) await saveEventFieldDiff(eventId, result.diff);

  if (result.error) {
    await updateEventStatus(eventId, "failed", result.error);
    return { success: false, error: result.error };
  }

  const needsReview = !force && result.reviewFields.length > 0;
  await updateEventStatus(eventId, needsReview ? "needs_review" : "processed");
  logger.info(needsReview ? "Webhook: game update needs review" : "Webhook: game update applied", {
    eventId,
    gameId,
    applied: result.appliedFields,
    review: result.reviewFields,
    force,
  });

  return {
    success: true,
    appliedFields: result.appliedFields,
    skippedFields: result.reviewFields,
  };
}
