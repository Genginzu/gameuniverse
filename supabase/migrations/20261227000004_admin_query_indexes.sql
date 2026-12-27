-- Admin listing indexes and bulk-import gap queries in SQL.
--
-- Context (admin performance audit, point 13):
--   * The admin lists search igdb_global_sync, esport_* and
--     platform_game_matches with ILIKE '%term%': without a trigram index each
--     search is a sequential scan (igdb_global_sync only had a tsvector index,
--     which ILIKE cannot use).
--   * The bulk-import page read every game_field_overrides row, then ran one
--     count per field with "NOT IN (<every overridden game id>)" in the URL,
--     and the same id list again for the games page.
--
-- Fix:
--   * GIN trigram indexes on the searched name columns.
--   * count_games_missing_fields(p_fields): every count in one scan of games,
--     overrides excluded with NOT EXISTS.
--   * list_games_missing_field(...): one page plus its total (window count).
--   Both are server-only (service_role) and only accept real games columns,
--   quoted with format(%I).

CREATE INDEX IF NOT EXISTS idx_igdb_global_sync_name_trgm
  ON public.igdb_global_sync USING gin (name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_esport_teams_name_trgm
  ON public.esport_teams USING gin (name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_esport_players_name_trgm
  ON public.esport_players USING gin (name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_esport_tournaments_name_trgm
  ON public.esport_tournaments USING gin (name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_esport_matches_name_trgm
  ON public.esport_matches USING gin (name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_platform_game_matches_name_trgm
  ON public.platform_game_matches USING gin (name extensions.gin_trgm_ops);

CREATE OR REPLACE FUNCTION public.assert_games_column(p_column text)
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_attribute
    WHERE attrelid = 'public.games'::regclass
      AND attname = p_column
      AND attnum > 0
      AND NOT attisdropped
  ) THEN
    RAISE EXCEPTION 'Unknown games column: %', p_column USING ERRCODE = '22023';
  END IF;
END;
$$;

COMMENT ON FUNCTION public.assert_games_column(text) IS
  'Raises unless p_column is a column of public.games. Guards the dynamic bulk-import gap queries.';

CREATE OR REPLACE FUNCTION public.count_games_missing_fields(p_fields jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_field jsonb;
  v_parts text[] := ARRAY[]::text[];
  v_result jsonb;
BEGIN
  FOR v_field IN SELECT value FROM jsonb_array_elements(p_fields) LOOP
    PERFORM public.assert_games_column(v_field->>'column');
    v_parts := v_parts || format(
      'jsonb_build_object(%L, count(*) FILTER (WHERE g.%I IS NULL AND NOT EXISTS ('
        || 'SELECT 1 FROM public.game_field_overrides o WHERE o.game_id = g.id AND o.field_name = %L)))',
      v_field->>'alias', v_field->>'column', v_field->>'override'
    );
  END LOOP;

  IF cardinality(v_parts) = 0 THEN
    RETURN '{}'::jsonb;
  END IF;

  EXECUTE format(
    'SELECT %s FROM public.games g WHERE g.igdb_id IS NOT NULL',
    array_to_string(v_parts, ' || ')
  ) INTO v_result;
  RETURN v_result;
END;
$$;

COMMENT ON FUNCTION public.count_games_missing_fields(jsonb) IS
  'Bulk import: IGDB games missing each field, overrides excluded. p_fields = [{alias, column, override}]. Service role only.';

CREATE OR REPLACE FUNCTION public.list_games_missing_field(
  p_column text,
  p_override text,
  p_limit integer,
  p_offset integer
)
RETURNS TABLE (
  id uuid,
  slug character varying,
  igdb_id integer,
  cover_image_url text,
  view_count integer,
  metascore integer,
  total bigint
)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  PERFORM public.assert_games_column(p_column);
  RETURN QUERY EXECUTE format(
    'SELECT g.id, g.slug, g.igdb_id, g.cover_image_url, g.view_count, g.metascore, count(*) OVER () '
      || 'FROM public.games g '
      || 'WHERE g.igdb_id IS NOT NULL AND g.%I IS NULL '
      || 'AND NOT EXISTS (SELECT 1 FROM public.game_field_overrides o '
      || 'WHERE o.game_id = g.id AND o.field_name = $1) '
      || 'ORDER BY g.view_count DESC NULLS LAST, g.metascore DESC NULLS LAST, g.id '
      || 'LIMIT $2 OFFSET $3',
    p_column
  ) USING p_override, LEAST(GREATEST(p_limit, 1), 1000), GREATEST(p_offset, 0);
END;
$$;

COMMENT ON FUNCTION public.list_games_missing_field(text, text, integer, integer) IS
  'Bulk import: one page of IGDB games missing p_column (overrides of p_override excluded), most viewed first, with the total. Service role only.';

REVOKE EXECUTE ON FUNCTION public.assert_games_column(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.count_games_missing_fields(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.list_games_missing_field(text, text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assert_games_column(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.count_games_missing_fields(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_games_missing_field(text, text, integer, integer) TO service_role;
