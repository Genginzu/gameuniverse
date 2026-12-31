-- Distinct game counts per company for the admin companies pages.
--
-- Counting game_companies rows counted a game twice when the company both developed and
-- published it, and the list fetched link rows through PostgREST (1000-row cap).
-- game_companies is publicly readable, so the function runs as the caller.

CREATE OR REPLACE FUNCTION public.company_game_counts(p_company_ids uuid[])
RETURNS TABLE (company_id uuid, game_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT gc.company_id, count(DISTINCT gc.game_id) AS game_count
  FROM public.game_companies gc
  WHERE gc.company_id = ANY (p_company_ids)
  GROUP BY gc.company_id;
$$;

COMMENT ON FUNCTION public.company_game_counts(uuid[]) IS
  'Number of distinct games linked to each given company (any role).';

GRANT EXECUTE ON FUNCTION public.company_game_counts(uuid[]) TO authenticated;
