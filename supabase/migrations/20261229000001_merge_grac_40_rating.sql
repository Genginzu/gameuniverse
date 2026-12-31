-- Merge the GRAC "40" rating into GRAC "18".
-- IGDB age rating category 40 ("18+") had no mapping, so the import created a
-- "GRAC 40" rating with no minimum age. It is the same adults-only rating as
-- category 26 ("19+" in Korean age), stored as GRAC "18". The import now maps
-- 40 to "18"; this moves the existing game links and removes the duplicate.

DO $$
DECLARE
  v_system_id uuid;
  v_source_id uuid;
  v_target_id uuid;
BEGIN
  SELECT id INTO v_system_id FROM public.rating_systems WHERE code = 'GRAC';
  IF v_system_id IS NULL THEN
    RETURN;
  END IF;

  SELECT id INTO v_source_id
  FROM public.ratings
  WHERE rating_system_id = v_system_id AND code = '40';
  IF v_source_id IS NULL THEN
    RETURN;
  END IF;

  SELECT id INTO v_target_id
  FROM public.ratings
  WHERE rating_system_id = v_system_id AND code = '18';

  IF v_target_id IS NULL THEN
    UPDATE public.ratings
    SET code = '18', display_name = 'GRAC 18', minimum_age = 18
    WHERE id = v_source_id;
    RETURN;
  END IF;

  UPDATE public.ratings AS target
  SET icon_url = source.icon_url
  FROM public.ratings AS source
  WHERE target.id = v_target_id
    AND source.id = v_source_id
    AND target.icon_url IS NULL;

  -- Games already linked to GRAC 18 keep that link; their GRAC 40 link is
  -- removed by the cascade below.
  UPDATE public.game_ratings AS gr
  SET rating_id = v_target_id
  WHERE gr.rating_id = v_source_id
    AND NOT EXISTS (
      SELECT 1
      FROM public.game_ratings AS existing
      WHERE existing.game_id = gr.game_id AND existing.rating_id = v_target_id
    );

  DELETE FROM public.ratings WHERE id = v_source_id;
END $$;
