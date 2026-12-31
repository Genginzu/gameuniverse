-- Admin character bulk import: remember characters IGDB has no image for.
--
-- Until now a character without an IGDB mug shot got main_image =
-- '/assets/no-cover.png' so it left the "missing image" list. The fake value
-- was shown as a real portrait and hid the character from any later retry.
--
-- Fix (same model as game_bulk_import_attempts, 20261228000009):
--   * character_bulk_import_attempts: one row per (character, field) the bulk
--     import tried without getting a value. field = the
--     character_field_overrides name (main_image).
--   * The gap RPCs skip those characters and the ones whose field an admin
--     overrode.
--   * Backfill: the '/assets/no-cover.png' placeholders become NULL plus an
--     attempt row (main_image), or NULL (background_image: the bulk import no
--     longer fills it, IGDB has no character background).
-- All objects are server-only (service_role).

CREATE TABLE IF NOT EXISTS public.character_bulk_import_attempts (
  character_id UUID NOT NULL REFERENCES public.characters(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (character_id, field)
);

COMMENT ON TABLE public.character_bulk_import_attempts IS
  'Admin bulk import: characters whose field IGDB had no value for. Excluded from the missing-field lists. Service role only.';
COMMENT ON COLUMN public.character_bulk_import_attempts.field IS
  'Tracked field name, same vocabulary as character_field_overrides.field_name.';
COMMENT ON COLUMN public.character_bulk_import_attempts.attempted_at IS
  'Last bulk import attempt that found no value.';

ALTER TABLE public.character_bulk_import_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.character_bulk_import_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.character_bulk_import_attempts TO service_role;

INSERT INTO public.character_bulk_import_attempts (character_id, field)
SELECT id, 'main_image' FROM public.characters WHERE main_image = '/assets/no-cover.png'
ON CONFLICT (character_id, field) DO NOTHING;
UPDATE public.characters SET main_image = NULL WHERE main_image = '/assets/no-cover.png';
UPDATE public.characters SET background_image = NULL
WHERE background_image = '/assets/no-cover.png';

CREATE OR REPLACE FUNCTION public.count_characters_missing_image()
RETURNS bigint
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT count(*)
  FROM public.characters c
  WHERE c.igdb_id IS NOT NULL
    AND c.main_image IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.character_field_overrides o
      WHERE o.character_id = c.id AND o.field_name = 'main_image'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.character_bulk_import_attempts a
      WHERE a.character_id = c.id AND a.field = 'main_image'
    );
$$;

COMMENT ON FUNCTION public.count_characters_missing_image() IS
  'Bulk import: IGDB characters without main_image, overrides and fruitless attempts excluded. Service role only.';

CREATE OR REPLACE FUNCTION public.list_characters_missing_image(p_limit integer, p_offset integer)
RETURNS TABLE (
  id uuid,
  slug character varying,
  igdb_id integer,
  view_count integer,
  total bigint
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT c.id, c.slug, c.igdb_id, c.view_count, count(*) OVER ()
  FROM public.characters c
  WHERE c.igdb_id IS NOT NULL
    AND c.main_image IS NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.character_field_overrides o
      WHERE o.character_id = c.id AND o.field_name = 'main_image'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.character_bulk_import_attempts a
      WHERE a.character_id = c.id AND a.field = 'main_image'
    )
  ORDER BY c.view_count DESC NULLS LAST, c.id
  LIMIT LEAST(GREATEST(p_limit, 1), 1000)
  OFFSET GREATEST(p_offset, 0);
$$;

COMMENT ON FUNCTION public.list_characters_missing_image(integer, integer) IS
  'Bulk import: one page of IGDB characters without main_image (overrides and fruitless attempts excluded), most viewed first, with the total. Service role only.';

CREATE OR REPLACE FUNCTION public.list_characters_missing_image_after(p_after uuid, p_limit integer)
RETURNS TABLE (
  id uuid,
  igdb_id integer
)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT c.id, c.igdb_id
  FROM public.characters c
  WHERE c.igdb_id IS NOT NULL
    AND c.main_image IS NULL
    AND (p_after IS NULL OR c.id > p_after)
    AND NOT EXISTS (
      SELECT 1 FROM public.character_field_overrides o
      WHERE o.character_id = c.id AND o.field_name = 'main_image'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.character_bulk_import_attempts a
      WHERE a.character_id = c.id AND a.field = 'main_image'
    )
  ORDER BY c.id
  LIMIT LEAST(GREATEST(p_limit, 1), 1000);
$$;

COMMENT ON FUNCTION public.list_characters_missing_image_after(uuid, integer) IS
  'Bulk import "all" mode: next page of IGDB characters without main_image in id order after p_after (keyset), same exclusions as list_characters_missing_image. Service role only.';

REVOKE EXECUTE ON FUNCTION public.count_characters_missing_image() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.list_characters_missing_image(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.list_characters_missing_image_after(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.count_characters_missing_image() TO service_role;
GRANT EXECUTE ON FUNCTION public.list_characters_missing_image(integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_characters_missing_image_after(uuid, integer) TO service_role;
