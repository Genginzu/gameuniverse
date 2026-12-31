/** Withdraws a catalog achievement from every player before a forced delete. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { computeLevel } from "@/lib/services/levelSystem";

type Client = SupabaseClient<Database>;

// PostgREST caps a response at 1000 rows; `.in()` lists stay short enough for the URL.
const PAGE_SIZE = 1000;
const CHUNK_SIZE = 200;

async function listHolderIds(supabase: Client, key: string): Promise<string[]> {
  const ids: string[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("player_achievements")
      .select("user_id")
      .eq("achievement_key", key)
      .order("user_id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) {
      logger.error("Error listing achievement holders", { error, key });
      throw error;
    }
    ids.push(...(data ?? []).map((row) => row.user_id));
    if (!data || data.length < PAGE_SIZE) return ids;
  }
}

async function updateLevels(supabase: Client, totals: Map<string, number>) {
  const idsByLevel = new Map<number, string[]>();
  for (const [userId, xpTotal] of totals) {
    const level = computeLevel(xpTotal);
    idsByLevel.set(level, [...(idsByLevel.get(level) ?? []), userId]);
  }
  for (const [level, ids] of idsByLevel) {
    const { error } = await supabase.from("profiles").update({ level }).in("id", ids);
    if (error) logger.error("Failed to update profile levels", { error, level });
  }
}

async function subtractXp(supabase: Client, userIds: string[], xpValue: number) {
  const { data, error } = await supabase
    .from("player_xp")
    .select("user_id, xp_total")
    .in("user_id", userIds);
  if (error) throw error;
  if (!data?.length) return;

  const updatedAt = new Date().toISOString();
  const totals = new Map(data.map((row) => [row.user_id, Math.max(0, row.xp_total - xpValue)]));
  const rows = [...totals].map(([user_id, xp_total]) => ({
    user_id,
    xp_total,
    updated_at: updatedAt,
  }));
  const { error: upsertError } = await supabase
    .from("player_xp")
    .upsert(rows, { onConflict: "user_id" });
  if (upsertError) throw upsertError;
  await updateLevels(supabase, totals);
}

/**
 * Deletes every player's unlock of `key` and takes back its XP (clamped to 0),
 * like a revoke per player. Returns the number of players affected.
 */
export async function removeAchievementFromPlayers(
  supabase: Client,
  key: string,
  xpValue: number
): Promise<number> {
  const holderIds = await listHolderIds(supabase, key);
  if (holderIds.length === 0) return 0;

  const { error } = await supabase.from("player_achievements").delete().eq("achievement_key", key);
  if (error) {
    logger.error("Error deleting achievement unlocks", { error, key });
    throw error;
  }

  try {
    for (let i = 0; i < holderIds.length; i += CHUNK_SIZE) {
      await subtractXp(supabase, holderIds.slice(i, i + CHUNK_SIZE), xpValue);
    }
  } catch (xpError) {
    logger.error("Failed to take back achievement XP", { error: xpError, key });
    throw xpError;
  }
  return holderIds.length;
}
