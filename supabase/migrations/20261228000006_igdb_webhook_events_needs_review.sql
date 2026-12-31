-- IGDB games update webhooks: admin review when IGDB would replace local data.
--
-- The igdb-processor now fills empty local fields automatically, keeps local
-- data when IGDB sends nothing, and leaves the event "needs_review" (admin
-- label « À vérifier ») when IGDB would replace existing data. The per-field
-- outcome is stored on the event so the admin diff page shows what the
-- processor decided.
--
-- Server-only table: no client grant change (admin access goes through RLS
-- policy "Admins can manage igdb_webhook_events").

-- 1. Allow the needs_review status (drops the inline CHECK, whatever its name).
DO $$
DECLARE
  v_constraint text;
BEGIN
  FOR v_constraint IN
    SELECT c.conname
      FROM pg_constraint c
     WHERE c.conrelid = 'public.igdb_webhook_events'::regclass
       AND c.contype = 'c'
       AND pg_get_constraintdef(c.oid) ILIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE public.igdb_webhook_events DROP CONSTRAINT %I', v_constraint);
  END LOOP;
END $$;

ALTER TABLE public.igdb_webhook_events
  ADD CONSTRAINT igdb_webhook_events_status_check
  CHECK (status IN ('received', 'processing', 'processed', 'needs_review', 'failed', 'ignored'));

COMMENT ON COLUMN public.igdb_webhook_events.status IS
  'Processing status: received, processing, processed, needs_review (IGDB would replace local data, admin decision pending), failed, ignored';

-- 2. Per-field outcome computed by the processor.
ALTER TABLE public.igdb_webhook_events
  ADD COLUMN IF NOT EXISTS field_diff JSONB;

COMMENT ON COLUMN public.igdb_webhook_events.field_diff IS
  'Per-field outcome of a games update: [{field, decision (unchanged | filled | review | kept | overwritten), hasOverride, incoming {display, count} | null, local {display, count}}]. Written by igdb-processor.';

-- 3. Retention: events waiting for an admin are not purged after 7 days.
CREATE OR REPLACE FUNCTION public.cleanup_old_igdb_webhook_events()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  DELETE FROM public.igdb_webhook_events
  WHERE created_at < now() - interval '7 days'
    AND status <> 'needs_review';
$$;

COMMENT ON FUNCTION public.cleanup_old_igdb_webhook_events() IS
  'Purges igdb_webhook_events older than 7 days (rolling retention), except events waiting for an admin review. Run daily by pg_cron.';
