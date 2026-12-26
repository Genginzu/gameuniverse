/**
 * Admin PandaScore sync runs (`/api/admin/esport/*`): full-sync job creation,
 * job polling and the merged history of incremental runs and full jobs.
 */
import "server-only";
import type { getSupabaseAdmin } from "@/lib/supabase-admin";
import { logger } from "@/lib/logger";
import {
  mergeSyncHistory,
  SYNC_JOB_HISTORY_COLUMNS,
  SYNC_LOG_HISTORY_COLUMNS,
  type SyncJobRow,
  type SyncLogRow,
  type SyncRunRecord,
} from "@/lib/pandascore/sync-history";
import type { SyncJobEntity } from "@/types/esport-sync";

type AdminClient = ReturnType<typeof getSupabaseAdmin>;

const HISTORY_MAX_FETCH = 200;

const SYNC_JOB_COLUMNS =
  "id, kind, entity, game, status, cursor, total_synced, total_errors, error_message, error_details, started_at, completed_at, last_chunk_at, created_at";

export type StartFullSyncResult =
  | { status: "started"; jobId: string }
  | { status: "in_progress"; existingJobId: string; existingStatus: string }
  | { status: "failed" };

async function triggerFirstChunk(jobId: string): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    logger.warn("triggerFirstChunk: Supabase URL or service key missing");
    return;
  }

  const url = `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/pandascore-full-sync`;
  await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${serviceKey}`,
    },
    body: JSON.stringify({ jobId }),
  });
}

/**
 * Refuses a second job while one is pending or running, inserts the job, then
 * fires the first chunk without awaiting it: the Edge Function self-reschedules.
 */
export async function startFullSync(
  supabase: AdminClient,
  filters: { game: string | null; entity: SyncJobEntity | null }
): Promise<StartFullSyncResult> {
  const { game, entity } = filters;
  const { data: active } = await supabase
    .from("pandascore_sync_jobs")
    .select("id, status")
    .in("status", ["pending", "running"])
    .order("created_at", { ascending: false })
    .limit(1);

  if (active && active.length > 0) {
    return {
      status: "in_progress",
      existingJobId: active[0].id,
      existingStatus: active[0].status,
    };
  }

  const kind = entity ? "entity" : "full";
  const { data: job, error } = await supabase
    .from("pandascore_sync_jobs")
    .insert({ kind, entity, game, status: "pending" })
    .select("id")
    .single();

  if (error || !job) {
    logger.error("Failed to insert sync job", { error });
    return { status: "failed" };
  }

  logger.info("Sync job created", { jobId: job.id, kind, entity, game });

  triggerFirstChunk(job.id as string).catch((err) => {
    logger.warn("Failed to trigger first chunk", { jobId: job.id, error: err });
  });

  return { status: "started", jobId: job.id as string };
}

export async function listSyncJobs(supabase: AdminClient, limit: number) {
  const { data, error } = await supabase
    .from("pandascore_sync_jobs")
    .select(SYNC_JOB_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    logger.error("Failed to list sync jobs", { error });
    return null;
  }
  return data ?? [];
}

/** Both tables stay small, so each is capped, merged by start date and paginated in memory. */
export async function getSyncHistory(supabase: AdminClient, page: number, limit: number) {
  const [logsResp, jobsResp] = await Promise.all([
    supabase
      .from("pandascore_sync_logs")
      .select(SYNC_LOG_HISTORY_COLUMNS)
      .order("started_at", { ascending: false })
      .limit(HISTORY_MAX_FETCH),
    supabase
      .from("pandascore_sync_jobs")
      .select(SYNC_JOB_HISTORY_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(HISTORY_MAX_FETCH),
  ]);

  if (logsResp.error) throw logsResp.error;
  if (jobsResp.error) throw jobsResp.error;

  const records: SyncRunRecord[] = [
    ...(logsResp.data ?? []).map((row) => ({
      source: "log" as const,
      row: row as unknown as SyncLogRow,
    })),
    ...(jobsResp.data ?? []).map((row) => ({
      source: "job" as const,
      row: row as unknown as SyncJobRow,
    })),
  ];

  return mergeSyncHistory(records, page, limit);
}
