-- Admin webhook list order: events needing an admin first.
--
-- list_priority is computed by Postgres from the row, so an event moves to
-- the right group as soon as its status or game link changes:
--   0 = needs_review (« À vérifier »)
--   1 = game event without a local game, importable (« À importer »)
--   2 = everything else
-- The admin list orders by (list_priority, created_at DESC).
--
-- Server-only table: no client grant change.

ALTER TABLE public.igdb_webhook_events
  ADD COLUMN IF NOT EXISTS list_priority SMALLINT GENERATED ALWAYS AS (
    CASE
      WHEN status = 'needs_review' THEN 0
      WHEN entity_type = 'games' AND game_id IS NULL AND event_type <> 'delete' THEN 1
      ELSE 2
    END
  ) STORED;

COMMENT ON COLUMN public.igdb_webhook_events.list_priority IS
  'Admin list group (generated): 0 needs_review, 1 game event to import (no local game, not a delete), 2 others.';

CREATE INDEX IF NOT EXISTS idx_webhook_events_list_priority
  ON public.igdb_webhook_events (entity_type, list_priority, created_at DESC);
