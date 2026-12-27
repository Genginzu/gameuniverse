-- Stop the igdb-processor re-trigger loop.
--
-- The trigger from 20261020000001 fired on INSERT OR UPDATE whenever
-- NEW.status = 'received'. The games-update handler puts events with
-- override conflicts back to 'received' for admin review, and the processor
-- links game_id / character_id with UPDATEs on rows still 'received': each of
-- those UPDATEs invoked the processor again on the same payload, endlessly.
--
-- Only a new event needs automatic processing, so the trigger now fires on
-- INSERT only. Manual re-processing goes through the admin "apply" route,
-- which calls the Edge Function directly with force=true.

DROP TRIGGER IF EXISTS igdb_webhook_event_to_processor ON public.igdb_webhook_events;
CREATE TRIGGER igdb_webhook_event_to_processor
  AFTER INSERT ON public.igdb_webhook_events
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_igdb_processor();

COMMENT ON TRIGGER igdb_webhook_event_to_processor ON public.igdb_webhook_events IS
  'Invokes the igdb-processor Edge Function once per new event (INSERT only, status received).';
