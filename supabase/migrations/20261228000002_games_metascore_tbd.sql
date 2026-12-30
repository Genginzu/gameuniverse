-- Marks the games that have no Metacritic score and will not get one ("TBD"),
-- set by hand from the admin global sync metascore tab. Covered by the existing
-- table grants and the admin-only UPDATE policy of public.games.

ALTER TABLE public.games
  ADD COLUMN IF NOT EXISTS metascore_tbd BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.games.metascore_tbd IS
  'True when an admin confirmed the game has no Metacritic score and will not get one. Removes it from the "not found on Metacritic" list.';
