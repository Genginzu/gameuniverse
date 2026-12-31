-- set_games_metadata: IGDB sending nothing never wipes local metadata.
--
-- Until now an empty list (no themes, no keywords, no websites...) or a null
-- rating replaced the local rows with nothing. Imports, the admin IGDB sync and
-- the webhook processor all write through this RPC, so a game whose IGDB entry
-- lost (or never had) a field lost the data an admin may have filled in.
--
-- New behaviour, per metadata key present in an item:
--   - non-empty value -> links / rows replaced, as before;
--   - empty list or null rating -> local data kept;
--   - in both cases the igdb_*_synced_at column is stamped, so the admin bulk
--     import does not list the game again as "never synced".
-- is_adult is only recomputed when themes are sent.
--
-- The admin form does not use this RPC (adminGameMetadata.ts writes the tables
-- directly), so an admin can still clear a field by hand.

CREATE OR REPLACE FUNCTION public.set_games_metadata(p_items JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_item JSONB;
  v_game_id UUID;
  v_meta JSONB;
  v_count INTEGER := 0;
  v_kind RECORD;
BEGIN
  -- Invoker rights: writes go through RLS (admins) or the service role.
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::jsonb)) LOOP
    v_game_id := (v_item->>'game_id')::uuid;
    v_meta := COALESCE(v_item->'metadata', '{}'::jsonb);
    CONTINUE WHEN v_game_id IS NULL;

    FOR v_kind IN
      SELECT * FROM (VALUES
        ('themes', 'themes', 'game_themes', 'theme_id', 'igdb_themes_synced_at'),
        ('game_modes', 'game_modes', 'game_game_modes', 'game_mode_id', 'igdb_game_modes_synced_at'),
        ('player_perspectives', 'player_perspectives', 'game_player_perspectives', 'player_perspective_id', 'igdb_player_perspectives_synced_at'),
        ('franchises', 'franchises', 'game_franchises', 'franchise_id', 'igdb_franchises_synced_at'),
        ('collections', 'series', 'game_series', 'series_id', 'igdb_franchises_synced_at'),
        ('keywords', 'keywords', 'game_keywords', 'keyword_id', 'igdb_keywords_synced_at'),
        ('game_engines', 'game_engines', 'game_game_engines', 'game_engine_id', 'igdb_game_engines_synced_at')
      ) AS k(meta_key, ref_table, link_table, link_column, synced_column)
    LOOP
      CONTINUE WHEN NOT v_meta ? v_kind.meta_key;
      IF jsonb_array_length(COALESCE(NULLIF(v_meta->v_kind.meta_key, 'null'::jsonb), '[]'::jsonb)) > 0 THEN
        PERFORM public.set_game_named_links(
          v_game_id, v_meta->v_kind.meta_key, v_kind.ref_table, v_kind.link_table, v_kind.link_column
        );
      END IF;
      EXECUTE format('UPDATE public.games SET %I = NOW() WHERE id = $1', v_kind.synced_column)
        USING v_game_id;
    END LOOP;

    IF jsonb_array_length(COALESCE(NULLIF(v_meta->'themes', 'null'::jsonb), '[]'::jsonb)) > 0 THEN
      UPDATE public.games
        SET is_adult = EXISTS (
          SELECT 1 FROM jsonb_array_elements(v_meta->'themes') e
          WHERE (CASE jsonb_typeof(e) WHEN 'number' THEN e::text::int ELSE (e->>'id')::int END) = 42
        )
        WHERE id = v_game_id;
    END IF;

    IF v_meta ? 'websites' THEN
      IF jsonb_array_length(COALESCE(NULLIF(v_meta->'websites', 'null'::jsonb), '[]'::jsonb)) > 0 THEN
        DELETE FROM public.game_websites WHERE game_id = v_game_id;
        INSERT INTO public.game_websites (game_id, url, type_id, trusted, position)
        SELECT DISTINCT ON (url) v_game_id, url, type_id, trusted, position FROM (
          SELECT NULLIF(TRIM(w.value->>'url'), '') AS url,
                 (w.value->>'type')::int AS type_id,
                 COALESCE((w.value->>'trusted')::boolean, FALSE) AS trusted,
                 (w.ordinality - 1)::int AS position
          FROM jsonb_array_elements(v_meta->'websites') WITH ORDINALITY AS w(value, ordinality)
        ) x
        WHERE url IS NOT NULL
        ORDER BY url, position
        ON CONFLICT (game_id, url) DO NOTHING;
      END IF;
      UPDATE public.games SET igdb_websites_synced_at = NOW() WHERE id = v_game_id;
    END IF;

    IF v_meta ? 'multiplayer_modes' THEN
      IF jsonb_array_length(COALESCE(NULLIF(v_meta->'multiplayer_modes', 'null'::jsonb), '[]'::jsonb)) > 0 THEN
        DELETE FROM public.game_multiplayer_modes WHERE game_id = v_game_id;
        INSERT INTO public.game_multiplayer_modes (
          game_id, igdb_platform_id, campaign_coop, drop_in, lan_coop, offline_coop,
          offline_coop_max, offline_max, online_coop, online_coop_max, online_max,
          splitscreen, splitscreen_online
        )
        SELECT v_game_id,
          CASE jsonb_typeof(m->'platform') WHEN 'number' THEN (m->>'platform')::int
            WHEN 'object' THEN (m->'platform'->>'id')::int END,
          COALESCE((m->>'campaigncoop')::boolean, FALSE),
          COALESCE((m->>'dropin')::boolean, FALSE),
          COALESCE((m->>'lancoop')::boolean, FALSE),
          COALESCE((m->>'offlinecoop')::boolean, FALSE),
          NULLIF((m->>'offlinecoopmax')::int, 0),
          NULLIF((m->>'offlinemax')::int, 0),
          COALESCE((m->>'onlinecoop')::boolean, FALSE),
          NULLIF((m->>'onlinecoopmax')::int, 0),
          NULLIF((m->>'onlinemax')::int, 0),
          COALESCE((m->>'splitscreen')::boolean, FALSE),
          COALESCE((m->>'splitscreenonline')::boolean, FALSE)
        FROM jsonb_array_elements(v_meta->'multiplayer_modes') m
        WHERE jsonb_typeof(m) = 'object';
      END IF;
      UPDATE public.games SET igdb_multiplayer_modes_synced_at = NOW() WHERE id = v_game_id;
    END IF;

    IF v_meta ? 'rating' THEN
      IF (v_meta->'rating'->>'total_rating') IS NOT NULL THEN
        UPDATE public.games
          SET igdb_total_rating = ROUND(((v_meta->'rating'->>'total_rating')::numeric), 2),
              igdb_total_rating_count = (v_meta->'rating'->>'total_rating_count')::int
          WHERE id = v_game_id;
      END IF;
      UPDATE public.games SET igdb_rating_synced_at = NOW() WHERE id = v_game_id;
    END IF;

    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

COMMENT ON FUNCTION public.set_games_metadata(JSONB) IS
  'Replaces the IGDB metadata of many games ([{game_id, metadata}]): themes, game modes, perspectives, franchises, collections, keywords, engines, websites, multiplayer modes, total rating. Only the keys present are considered; an empty list or null rating keeps the local data. Each key stamps its igdb_*_synced_at column. Writes go through RLS (admins) or the service role.';

REVOKE EXECUTE ON FUNCTION public.set_games_metadata(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_games_metadata(JSONB) TO authenticated, service_role;
