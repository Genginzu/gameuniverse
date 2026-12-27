-- Paginated admin search of game reviews and character comments in SQL.
--
-- Context (admin performance audit, point 13):
--   The admin lists searched by player name or game / character name by
--   collecting every matching id in the API (unbounded), then sending them back
--   in ".in('id', <ids>)": the URL grew with the result set. Sorting by player
--   or game / character name was done in JS on the current page only, so pages
--   were not globally sorted.
--
-- Fix:
--   list_admin_reviews(...) and list_admin_comments(...) filter, sort and page
--   in one query and return the page with its total (window count). The sort
--   column comes from a fixed whitelist (unknown values raise). Displayed
--   titles / names prefer the French translation, then English.
--   Server-only: granted to service_role, called by the admin routes after the
--   admin check.

CREATE OR REPLACE FUNCTION public.list_admin_reviews(
  p_term text,
  p_sort_by text,
  p_ascending boolean,
  p_limit integer,
  p_offset integer
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  game_id uuid,
  rating integer,
  content text,
  created_at timestamptz,
  updated_at timestamptz,
  username text,
  game_title text,
  total bigint
)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_order text;
BEGIN
  v_order := CASE p_sort_by
    WHEN 'created_at' THEN 'r.created_at'
    WHEN 'updated_at' THEN 'r.updated_at'
    WHEN 'rating' THEN 'r.rating'
    WHEN 'player_name' THEN 'lower(p.username)'
    WHEN 'game_title' THEN 'lower(t.title)'
  END;
  IF v_order IS NULL THEN
    RAISE EXCEPTION 'Unknown sort column: %', p_sort_by USING ERRCODE = '22023';
  END IF;

  RETURN QUERY EXECUTE format(
    'SELECT r.id, r.user_id, r.game_id, r.rating, r.content, r.created_at, r.updated_at,
            p.username::text, t.title::text, count(*) OVER ()
       FROM public.game_reviews r
       LEFT JOIN public.profiles p ON p.id = r.user_id
       LEFT JOIN LATERAL (
         SELECT gt.title FROM public.game_translations gt
          WHERE gt.game_id = r.game_id
          ORDER BY (gt.language_code = ''fr'') DESC, (gt.language_code = ''en'') DESC, gt.language_code
          LIMIT 1
       ) t ON true
      WHERE $1 IS NULL
         OR p.username ILIKE $1
         OR EXISTS (SELECT 1 FROM public.game_translations m
                     WHERE m.game_id = r.game_id AND m.title ILIKE $1)
      ORDER BY %s %s NULLS LAST, r.id
      LIMIT $2 OFFSET $3',
    v_order,
    CASE WHEN p_ascending THEN 'ASC' ELSE 'DESC' END
  )
  USING
    CASE WHEN nullif(trim(p_term), '') IS NULL THEN NULL ELSE '%' || trim(p_term) || '%' END,
    LEAST(GREATEST(p_limit, 1), 100),
    GREATEST(p_offset, 0);
END;
$$;

COMMENT ON FUNCTION public.list_admin_reviews(text, text, boolean, integer, integer) IS
  'Admin reviews page: optional search on player name / game title, whitelisted sort, total via window count. Service role only.';

CREATE OR REPLACE FUNCTION public.list_admin_comments(
  p_term text,
  p_sort_by text,
  p_ascending boolean,
  p_limit integer,
  p_offset integer
)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  character_id uuid,
  content text,
  created_at timestamptz,
  updated_at timestamptz,
  username text,
  character_name text,
  total bigint
)
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_order text;
BEGIN
  v_order := CASE p_sort_by
    WHEN 'created_at' THEN 'c.created_at'
    WHEN 'updated_at' THEN 'c.updated_at'
    WHEN 'player_name' THEN 'lower(p.username)'
    WHEN 'character_name' THEN 'lower(n.name)'
  END;
  IF v_order IS NULL THEN
    RAISE EXCEPTION 'Unknown sort column: %', p_sort_by USING ERRCODE = '22023';
  END IF;

  RETURN QUERY EXECUTE format(
    'SELECT c.id, c.user_id, c.character_id, c.content, c.created_at, c.updated_at,
            p.username::text, n.name::text, count(*) OVER ()
       FROM public.character_comments c
       LEFT JOIN public.profiles p ON p.id = c.user_id
       LEFT JOIN LATERAL (
         SELECT ct.name FROM public.character_translations ct
          WHERE ct.character_id = c.character_id
          ORDER BY (ct.language_code = ''fr'') DESC, (ct.language_code = ''en'') DESC, ct.language_code
          LIMIT 1
       ) n ON true
      WHERE $1 IS NULL
         OR p.username ILIKE $1
         OR EXISTS (SELECT 1 FROM public.character_translations m
                     WHERE m.character_id = c.character_id AND m.name ILIKE $1)
      ORDER BY %s %s NULLS LAST, c.id
      LIMIT $2 OFFSET $3',
    v_order,
    CASE WHEN p_ascending THEN 'ASC' ELSE 'DESC' END
  )
  USING
    CASE WHEN nullif(trim(p_term), '') IS NULL THEN NULL ELSE '%' || trim(p_term) || '%' END,
    LEAST(GREATEST(p_limit, 1), 100),
    GREATEST(p_offset, 0);
END;
$$;

COMMENT ON FUNCTION public.list_admin_comments(text, text, boolean, integer, integer) IS
  'Admin character comments page: optional search on player / character name, whitelisted sort, total via window count. Service role only.';

REVOKE EXECUTE ON FUNCTION public.list_admin_reviews(text, text, boolean, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.list_admin_comments(text, text, boolean, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_admin_reviews(text, text, boolean, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_admin_comments(text, text, boolean, integer, integer) TO service_role;
