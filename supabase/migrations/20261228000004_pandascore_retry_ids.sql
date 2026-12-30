-- Retry queue of the PandaScore incremental sync.
--
-- An incremental run advances its cursor even when some ids fail (fetch by id
-- or upsert error), and drops the ids above its per-type cap. Those ids are
-- queued here; every incremental run retries them with its own delta and
-- removes them once synced. Server-only: written by the Edge Function with the
-- service role.

CREATE TABLE IF NOT EXISTS public.pandascore_retry_ids (
  entity_type TEXT NOT NULL CHECK (entity_type IN ('team', 'player', 'tournament', 'match')),
  pandascore_id BIGINT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (entity_type, pandascore_id)
);

CREATE INDEX IF NOT EXISTS idx_pandascore_retry_ids_pending
  ON public.pandascore_retry_ids (entity_type, updated_at);

ALTER TABLE public.pandascore_retry_ids ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.pandascore_retry_ids IS
  'PandaScore ids the incremental sync failed to sync or skipped above its cap, retried by the next runs. Service role only.';
COMMENT ON COLUMN public.pandascore_retry_ids.attempts IS
  'Failed sync attempts. Ids at the retry limit stay for diagnosis and are no longer retried.';
COMMENT ON COLUMN public.pandascore_retry_ids.last_error IS
  'Error of the last failed attempt, or "capped" when the id was skipped above the per-type cap.';
