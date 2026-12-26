/** Personal goals (`player_goals`) of the signed-in player, scoped to their own rows. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { untypedTable } from "@/lib/utils/untypedTable";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

export type GoalWriteResult = { ok: true; goal: unknown } | { ok: false };

export interface NewPlayerGoal {
  goal_type: string;
  target_value: number;
  deadline: unknown;
}

export async function createPlayerGoal(
  supabase: Client,
  userId: string,
  goal: NewPlayerGoal
): Promise<GoalWriteResult> {
  const { data, error } = await untypedTable(supabase, "player_goals")
    .insert({
      user_id: userId,
      goal_type: goal.goal_type,
      target_value: goal.target_value,
      deadline: goal.deadline ?? null,
    })
    .select()
    .single();

  if (error) {
    logger.error("Error creating goal", { error });
    return { ok: false };
  }
  return { ok: true, goal: data };
}

export async function playerGoalExists(
  supabase: Client,
  userId: string,
  goalId: unknown
): Promise<boolean> {
  const { data, error } = await untypedTable(supabase, "player_goals")
    .select("id")
    .eq("id", goalId)
    .eq("user_id", userId)
    .single();
  return !error && Boolean(data);
}

export async function updatePlayerGoal(
  supabase: Client,
  userId: string,
  goalId: unknown,
  updates: Record<string, unknown>
): Promise<GoalWriteResult> {
  const { data, error } = await untypedTable(supabase, "player_goals")
    .update(updates)
    .eq("id", goalId)
    .eq("user_id", userId)
    .select()
    .single();

  if (error) {
    logger.error("Error updating goal", { error });
    return { ok: false };
  }
  return { ok: true, goal: data };
}

/** Returns false when the delete fails (logged). */
export async function deletePlayerGoal(
  supabase: Client,
  userId: string,
  goalId: string
): Promise<boolean> {
  const { error } = await untypedTable(supabase, "player_goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", userId);

  if (error) {
    logger.error("Error deleting goal", { error });
    return false;
  }
  return true;
}
