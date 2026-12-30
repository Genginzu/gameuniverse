-- Recover PandaScore full-sync jobs stuck in `running`.
--
-- The Edge Function claims a job by moving it pending -> running, then puts it
-- back to pending (next chunk), completed or failed at the end of the chunk.
-- When the runtime is killed mid-chunk (wall-clock limit, restart), the job
-- stays `running` forever: the watchdog only resumes `pending` jobs, and the
-- admin route refuses a new full sync while a job is pending or running.
--
-- The watchdog now first re-queues `running` jobs without progress for
-- 10 minutes (far above the Edge Function wall-clock limit), then resumes the
-- oldest pending one from its saved cursor, as before.

SELECT cron.schedule(
  'pandascore-full-sync-watchdog-1min',
  '* * * * *',
  $cron$
    UPDATE public.pandascore_sync_jobs
    SET status = 'pending'
    WHERE status = 'running'
      AND (last_chunk_at IS NULL OR last_chunk_at < now() - interval '10 minutes');

    SELECT public.invoke_edge_function('pandascore-full-sync', jsonb_build_object('jobId', j.id))
    FROM public.pandascore_sync_jobs j
    WHERE j.status = 'pending'
      AND (j.last_chunk_at IS NULL OR j.last_chunk_at < now() - interval '30 seconds')
    LIMIT 1;
  $cron$
);
