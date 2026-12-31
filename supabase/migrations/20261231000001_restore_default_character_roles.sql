-- Restore the default character roles and their FR/EN names.
-- They are reference data seeded by 20240320000001_character_roles.sql, but the
-- imported-data purge script (scripts/db/delete-all-games-characters.sql) used
-- to delete them, leaving the admin list, the character form picker and the
-- public role filter empty. Idempotent: existing rows are left untouched.

INSERT INTO public.character_roles (slug) VALUES
  ('protagonist'),
  ('antagonist'),
  ('supporting'),
  ('npc'),
  ('playable')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.character_role_translations (role_id, language_code, name)
SELECT cr.id, t.language_code, t.name
FROM public.character_roles cr
JOIN (VALUES
  ('protagonist', 'fr', 'Protagoniste'),
  ('antagonist', 'fr', 'Antagoniste'),
  ('supporting', 'fr', 'Secondaire'),
  ('npc', 'fr', 'PNJ'),
  ('playable', 'fr', 'Jouable'),
  ('protagonist', 'en', 'Protagonist'),
  ('antagonist', 'en', 'Antagonist'),
  ('supporting', 'en', 'Supporting'),
  ('npc', 'en', 'NPC'),
  ('playable', 'en', 'Playable')
) AS t(slug, language_code, name) ON cr.slug = t.slug
ON CONFLICT (role_id, language_code) DO NOTHING;
