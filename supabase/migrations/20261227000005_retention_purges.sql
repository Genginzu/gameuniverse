-- Retention for admin log tables and a single trending-score refresh.
--
-- Context (admin performance audit, point 15):
--   * pandascore_sync_logs gets ~288 rows a day (incremental sync every
--     5 min), pandascore_sync_jobs one row per full sync, game_import_events
--     one row per user import: none of them was ever purged.
--   * refresh_trending_scores() ran twice every Monday: at the end of the
--     Vercel cron /api/cron/refresh-popularity (05:00 UTC) and again from the
--     pg_cron job "refresh-trending-scores" (05:45 UTC).
--
-- Fix:
--   * Daily pg_cron purges: sync logs older than 30 days, finished sync jobs
--     older than 30 days (pending / running jobs are never touched), import
--     events older than 7 days (the import rate limit window is one hour).
--   * Unschedule the pg_cron trending refresh: the Vercel cron refreshes the
--     popularity primitives first, then the scores, in one run.
--   cron.schedule(name, ...) upserts by job name, so this is idempotent;
--   guarded when pg_cron is absent (same pattern as 20261018000018).

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    RETURN;
  END IF;

  PERFORM cron.schedule(
    'purge-pandascore-sync-logs',
    '7 3 * * *',
    $cron$DELETE FROM public.pandascore_sync_logs WHERE started_at < now() - interval '30 days';$cron$
  );

  PERFORM cron.schedule(
    'purge-pandascore-sync-jobs',
    '9 3 * * *',
    $cron$DELETE FROM public.pandascore_sync_jobs
      WHERE status IN ('completed', 'failed', 'cancelled')
        AND created_at < now() - interval '30 days';$cron$
  );

  PERFORM cron.schedule(
    'purge-game-import-events',
    '11 3 * * *',
    $cron$DELETE FROM public.game_import_events WHERE created_at < now() - interval '7 days';$cron$
  );

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-trending-scores') THEN
    PERFORM cron.unschedule('refresh-trending-scores');
  END IF;
END $$;
