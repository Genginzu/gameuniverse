/**
 * Webhook event lifecycle helpers for the processor.
 *
 * Each handler updates the event status as it progresses:
 *   received → processing → processed (success)
 *                          → failed   (error)
 *                          → needs_review (IGDB would replace local data)
 *
 * Automatic runs (DB trigger, INSERT only) first claim the event with
 * `claimReceivedEvent`; admin runs (force=true) skip the claim.
 */

import { getSupabaseAdmin } from "../../_shared/supabase-admin.ts";
import { untypedTable } from "../../_shared/untyped-table.ts";
import type { WebhookEventStatus } from "../../_shared/igdb-types.ts";

export async function updateEventStatus(
  eventId: string,
  status: WebhookEventStatus,
  errorMessage?: string
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const update: Record<string, unknown> = { status };

  if (status === "processed" || status === "failed" || status === "needs_review") {
    update.processed_at = new Date().toISOString();
  }
  if (errorMessage) {
    update.error_message = errorMessage;
  }

  await untypedTable(supabase, "igdb_webhook_events").update(update).eq("id", eventId);
}

/**
 * Atomically moves an event from `received` to `processing`.
 * Returns false when another invocation already claimed it (or it was
 * already handled), so duplicate deliveries do no work.
 */
export async function claimReceivedEvent(eventId: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await untypedTable(supabase, "igdb_webhook_events")
    .update({ status: "processing" })
    .eq("id", eventId)
    .eq("status", "received")
    .select("id");

  if (error) throw new Error(`Failed to claim event ${eventId}: ${error.message}`);
  return Array.isArray(data) && data.length > 0;
}

/** Stores the per-field outcome shown on the admin diff page. */
export async function saveEventFieldDiff(eventId: string, fieldDiff: unknown[]): Promise<void> {
  const supabase = getSupabaseAdmin();
  await untypedTable(supabase, "igdb_webhook_events")
    .update({ field_diff: fieldDiff })
    .eq("id", eventId);
}

export async function linkEventToGameId(eventId: string, gameId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  await untypedTable(supabase, "igdb_webhook_events").update({ game_id: gameId }).eq("id", eventId);
}

export async function linkEventToCharacterId(eventId: string, characterId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  await untypedTable(supabase, "igdb_webhook_events")
    .update({ character_id: characterId })
    .eq("id", eventId);
}
