-- Admin bulk import: remember games IGDB / Metacritic had nothing for.
--
-- Until now a game the bulk import could not fill either stayed in the
-- "missing" list forever (playtime, metascore: nothing written), or got a fake
-- value so it left the list (background_image_url = 'none',
-- release_date = '1970-01-01'). Fake values leaked into public listings, sorts
-- and filters; endless rows made every "20 / 40..." batch retry the same games.
--
-- Fix:
--   * game_bulk_import_attempts: one row per (game, field) the bulk import
--     tried without getting a value. field = the game_field_overrides name
--     (cover_image, background_image, release_date, metascore, playtime...).
--   * The gap RPCs skip those games, like they skip admin overrides.
--   * list_games_missing_field_after: keyset page for "all" mode, with the same
--     exclusions (the PostgREST query it replaces ignored admin overrides).
--   * Backfill: the 'none' / '1970-01-01' placeholders become NULL plus an
--     attempt row.
-- All objects are server-only (service_role).

CREATE TABLE IF NOT EXISTS public.game_bulk_import_attempts (
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (game_id, field)
);

COMMENT ON TABLE public.game_bulk_import_attempts IS
  'Admin bulk import: games whose field the source (IGDB, Metacritic) had no value for. Excluded from the missing-field lists. Service role only.';
COMMENT ON COLUMN public.game_bulk_import_attempts.field IS
  'Tracked field name, same vocabulary as game_field_overrides.field_name.';
COMMENT ON COLUMN public.game_bulk_import_attempts.attempted_at IS
  'Last bulk import attempt that found no value.';

ALTER TABLE public.game_bulk_import_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.game_bulk_import_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.game_bulk_import_attempts TO service_role;

INSERT INTO public.game_bulk_import_attempts (game_id, field)
SELECT id, 'background_image' FROM public.games WHERE background_image_url = 'none'
ON CONFLICT (game_id, field) DO NOTHING;
UPDATE public.games SET background_image_url = NULL WHERE background_image_url = 'none';

INSERT INTO public.game_bulk_import_attempts (game_id, field)
SELECT id, 'release_date' FROM public.games WHERE release_date = DATE '1970-01-01'
ON CONFLICT (game_id, field) DO NOTHING;
UPDATE public.games SET release_date = NULL WHERE release_date = DATE '1970-01-01';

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
        || 'SELECT 1 FROM public.game_field_overrides o WHERE o.game_id = g.id AND o.field_name = %L) '
        || 'AND NOT EXISTS (SELECT 1 FROM public.game_bulk_import_attempts a '
        || 'WHERE a.game_id = g.id AND a.field = %L)))',
      v_field->>'alias', v_field->>'column', v_field->>'override', v_field->>'override'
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
  'Bulk import: IGDB games missing each field, overrides and fruitless attempts excluded. p_fields = [{alias, column, override}]. Service role only.';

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
      || 'AND NOT EXISTS (SELECT 1 FROM public.game_bulk_import_attempts a '
      || 'WHERE a.game_id = g.id AND a.field = $1) '
      || 'ORDER BY g.view_count DESC NULLS LAST, g.metascore DESC NULLS LAST, g.id '
      || 'LIMIT $2 OFFSET $3',
    p_column
  ) USING p_override, LEAST(GREATEST(p_limit, 1), 1000), GREATEST(p_offset, 0);
END;
$$;

COMMENT ON FUNCTION public.list_games_missing_field(text, text, integer, integer) IS
  'Bulk import: one page of IGDB games missing p_column (overrides and fruitless attempts of p_override excluded), most viewed first, with the total. Service role only.';

CREATE OR REPLACE FUNCTION public.list_games_missing_field_after(
  p_column text,
  p_override text,
  p_after uuid,
  p_limit integer
)
RETURNS TABLE (
  id uuid,
  igdb_id integer
)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
BEGIN
  PERFORM public.assert_games_column(p_column);
  RETURN QUERY EXECUTE format(
    'SELECT g.id, g.igdb_id FROM public.games g '
      || 'WHERE g.igdb_id IS NOT NULL AND g.%I IS NULL '
      || 'AND ($2::uuid IS NULL OR g.id > $2) '
      || 'AND NOT EXISTS (SELECT 1 FROM public.game_field_overrides o '
      || 'WHERE o.game_id = g.id AND o.field_name = $1) '
      || 'AND NOT EXISTS (SELECT 1 FROM public.game_bulk_import_attempts a '
      || 'WHERE a.game_id = g.id AND a.field = $1) '
      || 'ORDER BY g.id LIMIT $3',
    p_column
  ) USING p_override, p_after, LEAST(GREATEST(p_limit, 1), 1000);
END;
$$;

COMMENT ON FUNCTION public.list_games_missing_field_after(text, text, uuid, integer) IS
  'Bulk import "all" mode: next page of IGDB games missing p_column in id order after p_after (keyset), same exclusions as list_games_missing_field. Service role only.';

REVOKE EXECUTE ON FUNCTION public.list_games_missing_field_after(text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_games_missing_field_after(text, text, uuid, integer) TO service_role;
