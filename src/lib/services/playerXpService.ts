/** Server-only XP writes shared by the AchievementEngine and admin achievement actions. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { computeLevel } from "@/lib/services/levelSystem";

export interface PlayerXpChange {
  previousXp: number;
  newXp: number;
  /** The new level when it changed, null otherwise. */
  newLevel: number | null;
}

/**
 * Adds `delta` (negative to subtract) to the player's XP through the atomic
 * `add_player_xp` RPC (clamped at 0), then syncs `profiles.level` when the
 * level changes. Throws when the XP write fails; a failed level sync is only
 * logged because the level is derived from XP and the next change fixes it.
 */
export async function applyPlayerXpDelta(
  supabase: SupabaseClient<Database>,
  userId: string,
  delta: number
): Promise<PlayerXpChange> {
  const { data, error } = await supabase.rpc("add_player_xp", {
    p_user_id: userId,
    p_delta: delta,
  });
  if (error) {
    logger.error("Failed to apply player XP delta", { error, userId, delta });
    throw error;
  }

  const row = Array.isArray(data) ? data[0] : data;
  const previousXp = row?.previous_xp ?? 0;
  const newXp = row?.new_xp ?? Math.max(0, previousXp + delta);
  const previousLevel = computeLevel(previousXp);
  const level = computeLevel(newXp);
  if (level === previousLevel) return { previousXp, newXp, newLevel: null };

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ level })
    .eq("id", userId);
  if (profileError) {
    logger.error("Failed to update profile level", { error: profileError, userId });
  }
  return { previousXp, newXp, newLevel: level };
}
