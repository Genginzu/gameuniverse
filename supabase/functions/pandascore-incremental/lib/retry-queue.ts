/**
 * Retry queue of the incremental sync (`pandascore_retry_ids`).
 *
 * The run advances its cursor even when some ids fail, and drops the ids above
 * its per-type cap: those ids are queued, then retried by the next runs next
 * to their own delta until they sync. An id failing RETRY_MAX_ATTEMPTS times
 * stays in the table for diagnosis but is no longer loaded.
 *
 * Queue reads and writes never fail the run: a broken queue only loses the
 * retries, like before the queue existed.
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { logger } from "../../_shared/logger.ts";
import { untypedTable } from "../../_shared/untyped-table.ts";

export const RETRY_MAX_ATTEMPTS = 10;
const RETRY_LOAD_LIMIT = 2000;
const TABLE = "pandascore_retry_ids";

export type RetryEntityType = "team" | "player" | "tournament" | "match";

export interface RetryEntry {
  entity_type: RetryEntityType;
  pandascore_id: number;
  attempts: number;
}

export interface RetryRow extends RetryEntry {
  last_error: string;
  updated_at: string;
}

/** Fresh incident ids first, then queued ids, deduplicated and cut at `cap`. */
export function planUpserts(
  freshIds: number[],
  retryIds: number[],
  cap: number
): { take: number[]; capped: number[] } {
  const merged = Array.from(new Set([...freshIds, ...retryIds]));
  return { take: merged.slice(0, cap), capped: merged.slice(cap) };
}

/**
 * Queue changes for one entity type after a successful run: synced and
 * deleted ids leave the queue, failed ids count one more attempt, capped ids
 * wait for the next run.
 */
export function retryChanges(input: {
  type: RetryEntityType;
  take: number[];
  failedIds: number[];
  capped: number[];
  deletedIds: number[];
  previousAttempts: Map<number, number>;
  now: Date;
}): { remove: number[]; upsert: RetryRow[] } {
  const failed = new Set(input.failedIds);
  const deleted = new Set(input.deletedIds);
  const updatedAt = input.now.toISOString();
  const row = (id: number, attempts: number, lastError: string): RetryRow => ({
    entity_type: input.type,
    pandascore_id: id,
    attempts,
    last_error: lastError,
    updated_at: updatedAt,
  });

  const remove = [
    ...input.take.filter((id) => !failed.has(id)),
    ...input.deletedIds.filter((id) => input.previousAttempts.has(id)),
  ];
  const upsert = [
    ...input.take
      .filter((id) => failed.has(id) && !deleted.has(id))
      .map((id) => row(id, (input.previousAttempts.get(id) ?? 0) + 1, "sync failed")),
    ...input.capped
      .filter((id) => !deleted.has(id))
      .map((id) => row(id, input.previousAttempts.get(id) ?? 0, "capped")),
  ];
  return { remove: Array.from(new Set(remove)), upsert };
}

export async function loadRetryEntries(supabase: SupabaseClient): Promise<RetryEntry[]> {
  const { data, error } = await untypedTable(supabase, TABLE)
    .select("entity_type, pandascore_id, attempts")
    .lt("attempts", RETRY_MAX_ATTEMPTS)
    .order("updated_at", { ascending: true })
    .limit(RETRY_LOAD_LIMIT);
  if (error) {
    logger.warn("pandascore-incremental: retry queue load failed", { error });
    return [];
  }
  return (data ?? []) as RetryEntry[];
}

export async function applyRetryChanges(
  supabase: SupabaseClient,
  type: RetryEntityType,
  changes: { remove: number[]; upsert: RetryRow[] }
): Promise<void> {
  if (changes.remove.length > 0) {
    const { error } = await untypedTable(supabase, TABLE)
      .delete()
      .eq("entity_type", type)
      .in("pandascore_id", changes.remove);
    if (error) logger.warn("pandascore-incremental: retry queue delete failed", { type, error });
  }
  if (changes.upsert.length > 0) {
    const { error } = await untypedTable(supabase, TABLE).upsert(changes.upsert, {
      onConflict: "entity_type,pandascore_id",
    });
    if (error) logger.warn("pandascore-incremental: retry queue upsert failed", { type, error });
  }
}
