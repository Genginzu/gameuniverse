/** Admin assignment and revocation of player achievements (`/api/admin/achievements/players`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { computeLevel } from "@/lib/services/levelSystem";

type Client = SupabaseClient<Database>;
type AdminClient = SupabaseClient;

const UNIQUE_VIOLATION = "23505";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PlayerAchievementResult =
  | { status: "ok" }
  | { status: "achievement_not_found" }
  | { status: "already_assigned" }
  | { status: "not_assigned" };

export async function listPlayerAchievementKeys(
  supabase: Client,
  userId: string
): Promise<string[]> {
  const { data: rows, error } = await supabase
    .from("player_achievements")
    .select("achievement_key")
    .eq("user_id", userId);
  if (error) {
    logger.error("Error fetching player achievements", { error, userId });
    throw error;
  }
  return (rows ?? []).map((row) => row.achievement_key);
}

async function findAchievementXp(
  supabase: AdminClient,
  achievementKey: string,
  failure: { message: string; context: Record<string, unknown> }
): Promise<number | null> {
  const { data, error } = await supabase
    .from("achievement_catalog")
    .select("xp_value")
    .eq("key", achievementKey)
    .maybeSingle();
  if (error) {
    logger.error(failure.message, { error, ...failure.context });
    throw error;
  }
  return data ? (data.xp_value as number) : null;
}

async function hasAchievement(supabase: AdminClient, userId: string, achievementKey: string) {
  const { data } = await supabase
    .from("player_achievements")
    .select("achievement_key")
    .eq("user_id", userId)
    .eq("achievement_key", achievementKey)
    .maybeSingle();
  return Boolean(data);
}

/** Inserts the achievement and adds its XP. Uses the service-role client (issue #372). */
export async function assignPlayerAchievement(
  supabase: AdminClient,
  userId: string,
  achievementKey: string
): Promise<PlayerAchievementResult> {
  const xpValue = await findAchievementXp(supabase, achievementKey, {
    message: "Error looking up achievement",
    context: { achievementKey },
  });
  if (xpValue === null) return { status: "achievement_not_found" };
  if (await hasAchievement(supabase, userId, achievementKey)) return { status: "already_assigned" };

  const { error } = await supabase.from("player_achievements").insert({
    user_id: userId,
    achievement_key: achievementKey,
    unlocked_at: new Date().toISOString(),
  });
  if (error?.code === UNIQUE_VIOLATION) return { status: "already_assigned" };
  if (error) {
    logger.error("Error inserting player achievement", { error, userId });
    throw error;
  }

  await updatePlayerXp(supabase, userId, xpValue, "add");
  return { status: "ok" };
}

/** Removes the achievement and subtracts its XP (clamped to 0). */
export async function revokePlayerAchievement(
  supabase: AdminClient,
  userId: string,
  achievementKey: string
): Promise<PlayerAchievementResult> {
  const xpValue = await findAchievementXp(supabase, achievementKey, {
    message: "Error looking up achievement for revoke",
    context: {},
  });
  if (xpValue === null) return { status: "achievement_not_found" };
  if (!(await hasAchievement(supabase, userId, achievementKey))) return { status: "not_assigned" };

  const { error } = await supabase
    .from("player_achievements")
    .delete()
    .eq("user_id", userId)
    .eq("achievement_key", achievementKey);
  if (error) {
    logger.error("Error deleting player achievement", { error, userId });
    throw error;
  }

  await updatePlayerXp(supabase, userId, xpValue, "subtract");
  return { status: "ok" };
}

/** Adds or subtracts XP in player_xp, then recalculates the profile level. */
async function updatePlayerXp(
  supabase: AdminClient,
  userId: string,
  xpValue: number,
  operation: "add" | "subtract"
) {
  const { data: xpRow } = await supabase
    .from("player_xp")
    .select("xp_total")
    .eq("user_id", userId)
    .maybeSingle();

  const currentXp = xpRow?.xp_total ?? 0;
  const newXpTotal = operation === "add" ? currentXp + xpValue : Math.max(0, currentXp - xpValue);

  const { error: xpError } = await supabase
    .from("player_xp")
    .upsert(
      { user_id: userId, xp_total: newXpTotal, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    );
  if (xpError) {
    logger.error("Failed to upsert player XP", { error: xpError, userId });
    return;
  }

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ level: computeLevel(newXpTotal) })
    .eq("id", userId);
  if (profileError) {
    logger.error("Failed to update profile level", { error: profileError, userId });
  }
}

export interface AdminPlayerSearchResult {
  id: string;
  username: string | null;
  avatarUrl: string | null;
}

/** Searches profiles by exact UUID, else by username (up to 20 results). */
export async function searchAdminPlayers(
  supabase: Client,
  query: string
): Promise<AdminPlayerSearchResult[]> {
  const isUuid = UUID_PATTERN.test(query);
  const base = supabase.from("profiles").select("id, username, avatar_url");
  const { data, error } = isUuid
    ? await base.eq("id", query).limit(1)
    : await base.ilike("username", `%${query}%`).limit(20);
  if (error) {
    logger.error(
      isUuid ? "Error searching player by UUID" : "Error searching players by username",
      { error }
    );
    throw error;
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    username: row.username,
    avatarUrl: row.avatar_url,
  }));
}
