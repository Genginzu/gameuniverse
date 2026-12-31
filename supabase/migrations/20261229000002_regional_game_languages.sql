-- Regional game languages: IGDB zh-CN / zh-TW / pt-BR now map to zh-Hans / zh-Hant / pt-BR
-- (src/lib/utils/languageCode.ts) instead of being merged into zh / pt.
--
-- 1. `zh` no longer comes from IGDB and only remains on games not resynced yet, where the
--    variant is unknown: give it a neutral name instead of "Chinese (Simplified)".
-- 2. Queue every global sync entry whose game still has a merged `zh` or `pt` row for the
--    "languages" phase, which rebuilds its languages from IGDB with the regional codes.

UPDATE public.supported_languages
SET name = 'Chinese', native_name = '中文'
WHERE code = 'zh';

UPDATE public.game_languages
SET language_name = 'Chinese'
WHERE language_code = 'zh';

UPDATE public.igdb_global_sync
SET is_languages_synced = FALSE
WHERE matched_game_id IN (
  SELECT DISTINCT game_id FROM public.game_languages WHERE language_code IN ('zh', 'pt')
);
