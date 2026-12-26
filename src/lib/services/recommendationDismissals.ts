/** "Not interested" feedback on recommendations (`recommendation_dismissals`, RLS-scoped to the caller). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { untypedTable } from "@/lib/utils/untypedTable";

type Client = SupabaseClient<Database>;

/** Idempotent: dismissing twice keeps one row. False on a database error. */
export async function dismissRecommendation(
  supabase: Client,
  userId: string,
  gameId: string
): Promise<boolean> {
  const { error } = await untypedTable(supabase, "recommendation_dismissals").upsert(
    { user_id: userId, game_id: gameId },
    { onConflict: "user_id,game_id", ignoreDuplicates: true }
  );
  if (error) {
    logger.error("Failed to dismiss recommendation", { error, gameId });
    return false;
  }
  return true;
}

/** Undoes a dismissal. False on a database error. */
export async function restoreRecommendation(
  supabase: Client,
  userId: string,
  gameId: string
): Promise<boolean> {
  const { error } = await untypedTable(supabase, "recommendation_dismissals")
    .delete()
    .eq("user_id", userId)
    .eq("game_id", gameId);
  if (error) {
    logger.error("Failed to restore recommendation", { error, gameId });
    return false;
  }
  return true;
}
