/** Admin assignment and revocation of player achievements (`/api/admin/achievements/players`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { applyPlayerXpDelta } from "@/lib/services/playerXpService";
import { escapeLikeWildcards } from "@/lib/utils/postgrestFilter";
import type { PlayerSearchResult, PlayerUnlockedAchievement } from "@/types/admin-achievements";

type Client = SupabaseClient<Database>;

const UNIQUE_VIOLATION = "23505";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PlayerAchievementResult =
  | { status: "ok" }
  | { status: "achievement_not_found" }
  | { status: "already_assigned" }
  | { status: "not_assigned" };

interface PlayerAchievementRow {
  user_id: string;
  achievement_key: string;
  unlocked_at: string;
  xp_awarded: number | null;
}

export async function listPlayerAchievements(
  supabase: Client,
  userId: string
): Promise<PlayerUnlockedAchievement[]> {
  const { data: rows, error } = await supabase
    .from("player_achievements")
    .select("achievement_key, unlocked_at, xp_awarded")
    .eq("user_id", userId);
  if (error) {
    logger.error("Error fetching player achievements", { error, userId });
    throw error;
  }
  return (rows ?? []).map((row) => ({
    key: row.achievement_key,
    unlockedAt: row.unlocked_at,
    xpAwarded: row.xp_awarded,
  }));
}

async function findAchievementXp(supabase: Client, achievementKey: string): Promise<number | null> {
  const { data, error } = await supabase
    .from("achievement_catalog")
    .select("xp_value")
    .eq("key", achievementKey)
    .maybeSingle();
  if (error) {
    logger.error("Error looking up achievement", { error, achievementKey });
    throw error;
  }
  return data ? data.xp_value : null;
}

async function deleteRevocation(supabase: Client, userId: string, achievementKey: string) {
  const { error } = await supabase
    .from("player_achievement_revocations")
    .delete()
    .eq("user_id", userId)
    .eq("achievement_key", achievementKey);
  if (error) logger.error("Failed to clear achievement revocation", { error, userId });
}

async function deletePlayerAchievement(supabase: Client, userId: string, achievementKey: string) {
  const { error } = await supabase
    .from("player_achievements")
    .delete()
    .eq("user_id", userId)
    .eq("achievement_key", achievementKey);
  if (error) logger.error("Failed to roll back player achievement", { error, userId });
}

/**
 * Inserts the achievement with the XP it grants, adds that XP and clears any
 * earlier admin revocation. The insert is undone when the XP write fails.
 */
export async function assignPlayerAchievement(
  supabase: Client,
  userId: string,
  achievementKey: string
): Promise<PlayerAchievementResult> {
  const xpValue = await findAchievementXp(supabase, achievementKey);
  if (xpValue === null) return { status: "achievement_not_found" };

  const { error } = await supabase.from("player_achievements").insert({
    user_id: userId,
    achievement_key: achievementKey,
    unlocked_at: new Date().toISOString(),
    xp_awarded: xpValue,
  });
  if (error?.code === UNIQUE_VIOLATION) return { status: "already_assigned" };
  if (error) {
    logger.error("Error inserting player achievement", { error, userId });
    throw error;
  }

  try {
    await applyPlayerXpDelta(supabase, userId, xpValue);
  } catch (xpError) {
    await deletePlayerAchievement(supabase, userId, achievementKey);
    throw xpError;
  }

  await deleteRevocation(supabase, userId, achievementKey);
  return { status: "ok" };
}

async function restorePlayerAchievement(supabase: Client, row: PlayerAchievementRow) {
  const { error } = await supabase.from("player_achievements").insert(row);
  if (error) logger.error("Failed to restore revoked achievement", { error, userId: row.user_id });
}

/**
 * Removes the achievement, records the revocation (the AchievementEngine then
 * never re-unlocks it) and subtracts the XP granted at unlock time. Every step
 * is undone when a later one fails.
 */
export async function revokePlayerAchievement(
  supabase: Client,
  userId: string,
  achievementKey: string
): Promise<PlayerAchievementResult> {
  const catalogXp = await findAchievementXp(supabase, achievementKey);
  if (catalogXp === null) return { status: "achievement_not_found" };

  const { data: deleted, error } = await supabase
    .from("player_achievements")
    .delete()
    .eq("user_id", userId)
    .eq("achievement_key", achievementKey)
    .select("user_id, achievement_key, unlocked_at, xp_awarded");
  if (error) {
    logger.error("Error deleting player achievement", { error, userId });
    throw error;
  }
  const row = deleted?.[0] as PlayerAchievementRow | undefined;
  if (!row) return { status: "not_assigned" };

  try {
    const { error: revocationError } = await supabase
      .from("player_achievement_revocations")
      .upsert(
        { user_id: userId, achievement_key: achievementKey, revoked_at: new Date().toISOString() },
        { onConflict: "user_id,achievement_key" }
      );
    if (revocationError) {
      logger.error("Failed to record achievement revocation", { error: revocationError, userId });
      throw revocationError;
    }
    await applyPlayerXpDelta(supabase, userId, -(row.xp_awarded ?? catalogXp));
  } catch (stepError) {
    await deleteRevocation(supabase, userId, achievementKey);
    await restorePlayerAchievement(supabase, row);
    throw stepError;
  }

  return { status: "ok" };
}

/** Searches profiles by exact UUID, else by username (up to 20 results). */
export async function searchAdminPlayers(
  supabase: Client,
  query: string
): Promise<PlayerSearchResult[]> {
  const isUuid = UUID_PATTERN.test(query);
  const base = supabase.from("profiles").select("id, username, avatar_url");
  const { data, error } = isUuid
    ? await base.eq("id", query).limit(1)
    : await base
        .ilike("username", `%${escapeLikeWildcards(query)}%`)
        .order("username")
        .limit(20);
  if (error) {
    logger.error(
      isUuid ? "Error searching player by UUID" : "Error searching players by username",
      { error }
    );
    throw error;
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    username: row.username ?? row.id,
    avatarUrl: row.avatar_url,
  }));
}
