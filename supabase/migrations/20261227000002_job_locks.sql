-- Expiring named locks for admin batch jobs.
--
-- Context:
--   The admin global-sync phases and bulk-import syncs pick "rows still to
--   sync" on every request. Two runners (two tabs, two admins) picked the same
--   rows and paid IGDB twice. A transaction-scoped advisory lock cannot span an
--   HTTP request, so the lock is a row with an expiry.
--
-- Design:
--   try_acquire_job_lock(name, ttl) inserts the lock, or takes over an expired
--   one, and returns a token; it returns NULL while another holder's lock is
--   live. release_job_lock(name, token) deletes the lock only for its holder.
--   The TTL covers a lambda killed at maxDuration without releasing.
--   Server-only: RLS with no policy, functions granted to service_role only.

CREATE TABLE IF NOT EXISTS public.job_locks (
  name TEXT PRIMARY KEY,
  token UUID NOT NULL,
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

COMMENT ON TABLE public.job_locks IS
  'Named expiring locks held by admin batch jobs (global-sync phases, bulk-import syncs). Service role only.';
COMMENT ON COLUMN public.job_locks.name IS 'Lock name, e.g. "global-sync:artworks".';
COMMENT ON COLUMN public.job_locks.token IS 'Holder token returned by try_acquire_job_lock(); required to release.';
COMMENT ON COLUMN public.job_locks.expires_at IS 'After this instant the lock can be taken over.';

ALTER TABLE public.job_locks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.job_locks FROM anon, authenticated;
GRANT ALL ON public.job_locks TO service_role;

CREATE OR REPLACE FUNCTION public.try_acquire_job_lock(
  p_name text,
  p_ttl_seconds integer
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_token uuid;
BEGIN
  IF p_name IS NULL OR p_ttl_seconds < 1 THEN
    RAISE EXCEPTION 'try_acquire_job_lock: invalid arguments' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.job_locks AS lock (name, token, expires_at)
  VALUES (p_name, gen_random_uuid(), now() + make_interval(secs => p_ttl_seconds))
  ON CONFLICT (name) DO UPDATE
    SET token = EXCLUDED.token, acquired_at = now(), expires_at = EXCLUDED.expires_at
    WHERE lock.expires_at <= now()
  RETURNING token INTO v_token;

  RETURN v_token;
END;
$$;

COMMENT ON FUNCTION public.try_acquire_job_lock(text, integer) IS
  'Takes the named lock for p_ttl_seconds. Returns the holder token, or NULL while another live holder has it.';

CREATE OR REPLACE FUNCTION public.release_job_lock(
  p_name text,
  p_token uuid
)
RETURNS void
LANGUAGE sql
SET search_path = ''
AS $$
  DELETE FROM public.job_locks WHERE name = p_name AND token = p_token;
$$;

COMMENT ON FUNCTION public.release_job_lock(text, uuid) IS
  'Releases the named lock if p_token still holds it.';

REVOKE EXECUTE ON FUNCTION public.try_acquire_job_lock(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_job_lock(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.try_acquire_job_lock(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_job_lock(text, uuid) TO service_role;
