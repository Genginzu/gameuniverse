-- Shorten the stale-running threshold of the PandaScore full-sync watchdog
-- from 10 to 3 minutes.
--
-- The project runs under the 150s Edge Function wall clock, and a live chunk
-- refreshes last_chunk_at every few pages: a job without progress for 3
-- minutes cannot have a chunk still running. A killed chunk now resumes after
-- 3-4 minutes instead of 10-11.

SELECT cron.schedule(
  'pandascore-full-sync-watchdog-1min',
  '* * * * *',
  $cron$
    UPDATE public.pandascore_sync_jobs
    SET status = 'pending'
    WHERE status = 'running'
      AND (last_chunk_at IS NULL OR last_chunk_at < now() - interval '3 minutes');

    SELECT public.invoke_edge_function('pandascore-full-sync', jsonb_build_object('jobId', j.id))
    FROM public.pandascore_sync_jobs j
    WHERE j.status = 'pending'
      AND (j.last_chunk_at IS NULL OR j.last_chunk_at < now() - interval '30 seconds')
    LIMIT 1;
  $cron$
);
