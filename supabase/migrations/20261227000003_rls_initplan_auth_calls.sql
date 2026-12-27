-- Evaluate is_admin() and auth.uid() once per query in RLS policies.
--
-- Context:
--   Most policies call public.is_admin() (plpgsql, reads auth.users) or
--   auth.uid() bare. Postgres then evaluates them for every row scanned. Wrapped
--   in a scalar sub-select, "(select auth.uid())", the planner runs them once
--   as an initPlan and reuses the value (Supabase RLS performance guidance).
--   Only 4 is_admin() and 18 auth.uid() call sites were wrapped.
--
-- Fix:
--   Rewrite USING / WITH CHECK of every policy in public and storage that still
--   has a bare call. The semantics are unchanged: both functions are STABLE and
--   take no row input. Already-wrapped calls are kept as they are. Roles and
--   commands of the policies are not touched (ALTER POLICY only swaps the
--   expressions).
--
--   pg_policies deparses expressions relative to the search_path, so it is
--   pinned to public for reading and rewriting alike.

DO $$
DECLARE
  pol record;
  new_qual text;
  new_check text;
  rewritten integer := 0;
BEGIN
  PERFORM set_config('search_path', 'public', true);

  FOR pol IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname IN ('public', 'storage')
      AND (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ~ '(auth\.uid\(\)|is_admin\(\))'
  LOOP
    new_qual := pol.qual;
    new_check := pol.with_check;

    -- Park the calls that are already wrapped, wrap the bare ones, then restore.
    new_qual := regexp_replace(new_qual, '\( SELECT auth\.uid\(\) AS uid\)', '__WRAPPED_UID__', 'g');
    new_qual := regexp_replace(new_qual, '\( SELECT (public\.)?is_admin\(\) AS is_admin\)', '__WRAPPED_ADMIN__', 'g');
    new_qual := regexp_replace(new_qual, 'auth\.uid\(\)', '(SELECT auth.uid())', 'g');
    new_qual := regexp_replace(new_qual, '(public\.)?is_admin\(\)', '(SELECT public.is_admin())', 'g');
    new_qual := replace(new_qual, '__WRAPPED_UID__', '(SELECT auth.uid())');
    new_qual := replace(new_qual, '__WRAPPED_ADMIN__', '(SELECT public.is_admin())');

    new_check := regexp_replace(new_check, '\( SELECT auth\.uid\(\) AS uid\)', '__WRAPPED_UID__', 'g');
    new_check := regexp_replace(new_check, '\( SELECT (public\.)?is_admin\(\) AS is_admin\)', '__WRAPPED_ADMIN__', 'g');
    new_check := regexp_replace(new_check, 'auth\.uid\(\)', '(SELECT auth.uid())', 'g');
    new_check := regexp_replace(new_check, '(public\.)?is_admin\(\)', '(SELECT public.is_admin())', 'g');
    new_check := replace(new_check, '__WRAPPED_UID__', '(SELECT auth.uid())');
    new_check := replace(new_check, '__WRAPPED_ADMIN__', '(SELECT public.is_admin())');

    IF new_qual IS NOT DISTINCT FROM pol.qual AND new_check IS NOT DISTINCT FROM pol.with_check THEN
      CONTINUE;
    END IF;

    BEGIN
      IF new_qual IS NOT NULL AND new_check IS NOT NULL THEN
        EXECUTE format('ALTER POLICY %I ON %I.%I USING (%s) WITH CHECK (%s)',
          pol.policyname, pol.schemaname, pol.tablename, new_qual, new_check);
      ELSIF new_qual IS NOT NULL THEN
        EXECUTE format('ALTER POLICY %I ON %I.%I USING (%s)',
          pol.policyname, pol.schemaname, pol.tablename, new_qual);
      ELSE
        EXECUTE format('ALTER POLICY %I ON %I.%I WITH CHECK (%s)',
          pol.policyname, pol.schemaname, pol.tablename, new_check);
      END IF;
      rewritten := rewritten + 1;
    EXCEPTION WHEN insufficient_privilege THEN
      -- storage.objects belongs to supabase_storage_admin on some projects.
      RAISE NOTICE 'Skipped policy % on %.% (not owner)', pol.policyname, pol.schemaname, pol.tablename;
    END;
  END LOOP;

  RAISE NOTICE 'Rewrote % RLS policies with (SELECT ...) wrapped auth calls', rewritten;
END $$;
