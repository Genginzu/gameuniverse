-- Drop duplicate IGDB webhook deliveries before they reach the processor.
--
-- Context (admin performance audit, point 15):
--   IGDB re-sends the same notification (retries after a slow answer, bursts
--   of identical updates, manual test sends). Every delivery inserted a row in
--   igdb_webhook_events, and every INSERT invokes the igdb-processor Edge
--   Function (trigger from 20261227000001): the same payload was processed
--   again, with its IGDB calls, DB writes and ISR revalidations.
--
-- Fix:
--   * payload_hash column: md5 of the jsonb payload (jsonb text is canonical,
--     so key order in the delivery does not matter).
--   * record_igdb_webhook_event(...): under an advisory lock on
--     (entity, method, igdb id), returns the existing event when the same
--     payload arrived in the last 24 hours, otherwise inserts it. A duplicate
--     inserts nothing, so the processor trigger does not fire.
--   Server-only: called by the igdb-webhook Edge Function with the service role.

ALTER TABLE public.igdb_webhook_events
  ADD COLUMN IF NOT EXISTS payload_hash TEXT;

COMMENT ON COLUMN public.igdb_webhook_events.payload_hash IS
  'md5 of the jsonb payload, set by record_igdb_webhook_event() to detect duplicate deliveries.';

CREATE INDEX IF NOT EXISTS idx_webhook_events_dedup
  ON public.igdb_webhook_events (igdb_id, entity_type, event_type, created_at DESC);

CREATE OR REPLACE FUNCTION public.record_igdb_webhook_event(
  p_event_type text,
  p_entity_type text,
  p_igdb_id bigint,
  p_payload jsonb
)
RETURNS TABLE (event_id uuid, duplicate boolean)
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_hash text := md5(p_payload::text);
  v_existing uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(
    hashtextextended(p_entity_type || ':' || p_event_type || ':' || p_igdb_id::text, 0)
  );

  SELECT e.id INTO v_existing
    FROM public.igdb_webhook_events e
   WHERE e.igdb_id = p_igdb_id
     AND e.entity_type = p_entity_type
     AND e.event_type = p_event_type
     AND e.payload_hash = v_hash
     AND e.created_at > now() - interval '24 hours'
   ORDER BY e.created_at DESC
   LIMIT 1;

  IF v_existing IS NOT NULL THEN
    RETURN QUERY SELECT v_existing, true;
    RETURN;
  END IF;

  RETURN QUERY
    INSERT INTO public.igdb_webhook_events
      (event_type, entity_type, igdb_id, payload, payload_hash, status)
    VALUES (p_event_type, p_entity_type, p_igdb_id, p_payload, v_hash, 'received')
    RETURNING id, false;
END;
$$;

COMMENT ON FUNCTION public.record_igdb_webhook_event(text, text, bigint, jsonb) IS
  'Inserts an IGDB webhook event unless the same payload arrived in the last 24 h; returns the event id and whether it was a duplicate. Service role only.';

REVOKE EXECUTE ON FUNCTION public.record_igdb_webhook_event(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_igdb_webhook_event(text, text, bigint, jsonb) TO service_role;
