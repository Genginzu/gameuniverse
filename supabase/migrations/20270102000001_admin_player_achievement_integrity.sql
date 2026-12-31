-- Migration: admin player achievement integrity
-- Objective: make admin assignment/revocation of player achievements durable
-- and keep player XP consistent.
--   1. player_achievements.xp_awarded stores the XP granted at unlock time, so a
--      revocation removes exactly what was given even if the catalog changed.
--   2. player_achievement_revocations records admin revocations, so the
--      AchievementEngine no longer re-unlocks a revoked achievement.
--   3. add_player_xp() applies an XP delta atomically (row lock, clamped at 0)
--      instead of a read-then-write from the application.
-- All three objects are server-only: no anon/authenticated grant.

-- 1. XP granted at unlock time
ALTER TABLE public.player_achievements
  ADD COLUMN IF NOT EXISTS xp_awarded INTEGER;

UPDATE public.player_achievements AS pa
SET xp_awarded = c.xp_value
FROM public.achievement_catalog AS c
WHERE c.key = pa.achievement_key
  AND pa.xp_awarded IS NULL;

COMMENT ON COLUMN public.player_achievements.xp_awarded IS
  'XP granted when the achievement was unlocked (subtracted on revocation). NULL for legacy rows whose catalog entry no longer exists.';

-- 2. Admin revocations
CREATE TABLE IF NOT EXISTS public.player_achievement_revocations (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_key VARCHAR(50) NOT NULL,
  revoked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_key)
);

ALTER TABLE public.player_achievement_revocations ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.player_achievement_revocations IS
  'Achievements an admin revoked from a player: the AchievementEngine never re-unlocks them automatically. Cleared when an admin assigns the achievement again.';

-- 3. Atomic XP delta
CREATE OR REPLACE FUNCTION public.add_player_xp(p_user_id UUID, p_delta INTEGER)
RETURNS TABLE (previous_xp INTEGER, new_xp INTEGER)
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_previous INTEGER;
BEGIN
  INSERT INTO public.player_xp (user_id, xp_total)
  VALUES (p_user_id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT x.xp_total INTO v_previous
  FROM public.player_xp AS x
  WHERE x.user_id = p_user_id
  FOR UPDATE;

  previous_xp := v_previous;
  new_xp := GREATEST(0, v_previous + p_delta);

  UPDATE public.player_xp AS x
  SET xp_total = new_xp, updated_at = now()
  WHERE x.user_id = p_user_id;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.add_player_xp(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_player_xp(UUID, INTEGER) TO service_role;

COMMENT ON FUNCTION public.add_player_xp(UUID, INTEGER) IS
  'Adds p_delta (may be negative) to player_xp.xp_total atomically, clamped at 0. Returns the totals before and after. Server-only.';
