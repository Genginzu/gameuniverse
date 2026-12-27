/** Daily library-sync cron (`/api/cron/sync-libraries`): candidate rotation and per-account runs. */
import "server-only";

import { logger } from "@/lib/logger";
import { runLibrarySyncJob } from "@/lib/services/library-sync";
import { createSyncJob } from "@/lib/services/librarySyncJobs";
import type { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  SYNCABLE_PLATFORMS,
  isSyncablePlatform,
  type SyncablePlatform,
} from "@/types/library-sync";

type AdminClient = ReturnType<typeof getSupabaseAdmin>;

export interface SyncCandidate {
  playerId: string;
  platform: SyncablePlatform;
}

interface SyncOutcome {
  playerId: string;
  platform: SyncablePlatform;
  status: "succeeded" | "continuing" | "failed" | "skipped";
  ok: boolean;
  jobId?: string;
  matched?: number;
  total?: number;
  error?: string;
}

/**
 * Linked syncable accounts, never-synced first, then least recently synced.
 * Throws the database error when the select fails.
 */
export async function listLibrarySyncCandidates(
  admin: AdminClient,
  limit: number
): Promise<SyncCandidate[]> {
  const { data: rows, error } = await admin
    .from("player_linked_platforms")
    .select("player_id, platform")
    .in("platform", [...SYNCABLE_PLATFORMS])
    .order("last_library_sync_at", { ascending: true, nullsFirst: true })
    .order("id", { ascending: true })
    .limit(limit);

  if (error) throw error;

  const candidates: SyncCandidate[] = [];
  for (const row of (rows ?? []) as Array<{ player_id: string; platform: string }>) {
    if (isSyncablePlatform(row.platform)) {
      candidates.push({ playerId: row.player_id, platform: row.platform });
    }
  }
  return candidates;
}

/** Runs one account through the job system; an account already syncing is skipped. */
async function syncCandidate(admin: AdminClient, candidate: SyncCandidate): Promise<SyncOutcome> {
  const { playerId, platform } = candidate;
  try {
    const { job, alreadyRunning } = await createSyncJob(admin, playerId, platform);
    if (alreadyRunning) {
      return { playerId, platform, status: "skipped", ok: true, jobId: job.id };
    }
    const outcome = await runLibrarySyncJob({ admin, jobId: job.id, userId: playerId, platform });
    return { playerId, platform, jobId: job.id, ok: outcome.status !== "failed", ...outcome };
  } catch (err) {
    const message = err instanceof Error ? err.message : "sync failed";
    logger.error("cron sync-libraries user failed", { playerId, platform, message });
    return { playerId, platform, status: "failed", ok: false, error: message };
  }
}

/** Stops starting accounts after this much work, inside the route's 300 s maxDuration. */
export const LIBRARY_SYNC_BUDGET_MS = 240_000;

/**
 * Syncs the candidates one after the other and reports the counts. Accounts
 * not started before the budget runs out stay least recently synced, so the
 * next run picks them first.
 */
export async function syncLibraryCandidates(
  admin: AdminClient,
  candidates: SyncCandidate[],
  budgetMs: number = LIBRARY_SYNC_BUDGET_MS
) {
  const deadline = Date.now() + budgetMs;
  const outcomes: SyncOutcome[] = [];
  for (const candidate of candidates) {
    if (Date.now() >= deadline) break;
    outcomes.push(await syncCandidate(admin, candidate));
  }
  return {
    processed: outcomes.length,
    deferred: candidates.length - outcomes.length,
    succeeded: outcomes.filter((o) => o.ok && o.status !== "skipped").length,
    failed: outcomes.filter((o) => !o.ok).length,
    skipped: outcomes.filter((o) => o.status === "skipped").length,
    outcomes,
  };
}
