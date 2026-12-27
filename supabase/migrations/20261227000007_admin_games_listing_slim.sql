-- Slim the admin games listing to the columns the admin list displays.
--
-- Context (admin performance audit, point 13):
--   get_admin_games_listing() built, for every row of the page, the full
--   description, system_requirements, every translation (with descriptions),
--   genres, developers, publishers and four media counts (four extra count(*)
--   sub-queries per game). The admin list and the character form pickers only
--   read id, slug, title, cover, release date and update date.
--
-- Fix:
--   Same signature, search, count, sort and paging; each row now carries
--   id, slug, title, cover_image_url, release_date, created_at, updated_at.
--   CREATE OR REPLACE keeps the existing grants (service_role only, migration
--   20261018000013).

CREATE OR REPLACE FUNCTION public.get_admin_games_listing(
  p_locale text DEFAULT 'fr'::text,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0,
  p_search text DEFAULT NULL::text,
  p_sort_by text DEFAULT 'created_at'::text,
  p_sort_order text DEFAULT 'desc'::text
)
RETURNS json
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_total_count INT;
  v_games       JSON;
  v_search_ids  UUID[];
  v_order_dir   TEXT;
  v_sql         TEXT;
BEGIN
  IF p_sort_order = 'asc' THEN v_order_dir := 'ASC';
  ELSE v_order_dir := 'DESC';
  END IF;

  IF p_search IS NOT NULL AND p_search <> '' THEN
    SELECT array_agg(DISTINCT gt.game_id)
      INTO v_search_ids
      FROM game_translations gt
     WHERE gt.title ILIKE '%' || p_search || '%';

    IF v_search_ids IS NULL THEN
      RETURN json_build_object('games', '[]'::json, 'totalCount', 0);
    END IF;
  END IF;

  IF v_search_ids IS NOT NULL THEN
    SELECT count(*) INTO v_total_count
      FROM games g WHERE g.id = ANY(v_search_ids);
  ELSE
    SELECT count(*) INTO v_total_count FROM games;
  END IF;

  v_sql := $q$
    SELECT json_agg(row_data)
    FROM (
      SELECT json_build_object(
        'id',              g.id,
        'slug',            g.slug,
        'cover_image_url', g.cover_image_url,
        'release_date',    g.release_date,
        'created_at',      g.created_at,
        'updated_at',      g.updated_at,
        'title', COALESCE(
          (SELECT gt.title FROM game_translations gt
           WHERE gt.game_id = g.id AND gt.language_code = $1 LIMIT 1),
          (SELECT gt.title FROM game_translations gt
           WHERE gt.game_id = g.id LIMIT 1),
          'Untitled'
        )
      ) AS row_data
      FROM games g
      WHERE ($4::uuid[] IS NULL OR g.id = ANY($4))
      ORDER BY
        CASE $5
          WHEN 'title' THEN COALESCE(
            (SELECT gt.title FROM game_translations gt
             WHERE gt.game_id = g.id AND gt.language_code = $1 LIMIT 1),
            (SELECT gt.title FROM game_translations gt
             WHERE gt.game_id = g.id LIMIT 1),
            'zzz')
          WHEN 'release_date' THEN COALESCE(g.release_date::text, '0000-01-01')
          ELSE g.created_at::text
        END
  $q$
  || ' ' || v_order_dir || ' LIMIT $2 OFFSET $3 ) sub';

  EXECUTE v_sql INTO v_games
    USING p_locale, p_limit, p_offset, v_search_ids, p_sort_by;

  RETURN json_build_object(
    'games',      COALESCE(v_games, '[]'::json),
    'totalCount', v_total_count
  );
END;
$function$;

COMMENT ON FUNCTION public.get_admin_games_listing(text, integer, integer, text, text, text) IS
  'Admin games list page: id, slug, title, cover, release / update dates, with search, sort and total. Service role only.';
