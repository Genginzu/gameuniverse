import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import type { SyncJob } from "@/types/esport-sync";

interface JobsResponse {
  jobs: SyncJob[];
}

const ACTIVE_JOB_POLL_MS = 4000;

function findActiveJob(jobs: SyncJob[]): SyncJob | null {
  return jobs.find((job) => job.status === "pending" || job.status === "running") ?? null;
}

/** Polls only while a job is pending or running; idle pages do not poll. */
export function esportJobsRefreshInterval(latest: JobsResponse | undefined): number {
  return findActiveJob(latest?.jobs ?? []) ? ACTIVE_JOB_POLL_MS : 0;
}

/**
 * Esport full-sync jobs. `onJobFinished` runs once when the active job ends,
 * so callers refresh dependent data (history) without polling it.
 */
export function useEsportSyncJobs(onJobFinished: () => void) {
  // SWR evaluates a function `refreshInterval` only when the polling effect
  // starts, before the first response: a stable function never starts the
  // polling. A number re-schedules it whenever it changes.
  const [pollMs, setPollMs] = useState(0);
  const { data, mutate } = useSWR<JobsResponse>("/api/admin/esport/sync-jobs?limit=10", {
    refreshInterval: pollMs,
    onSuccess: (latest) => setPollMs(esportJobsRefreshInterval(latest)),
  });
  const activeJob = findActiveJob(data?.jobs ?? []);
  const activeJobId = activeJob?.id ?? null;
  const previousActiveId = useRef<string | null>(null);
  const onJobFinishedRef = useRef(onJobFinished);

  useEffect(() => {
    onJobFinishedRef.current = onJobFinished;
  }, [onJobFinished]);

  useEffect(() => {
    if (previousActiveId.current && previousActiveId.current !== activeJobId) {
      onJobFinishedRef.current();
    }
    previousActiveId.current = activeJobId;
  }, [activeJobId]);

  return { activeJob, refreshJobs: mutate };
}
