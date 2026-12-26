/** Count of friend requests waiting for a player's answer. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";

/** Returns null when the count query fails (logged). */
export async function countPendingFriendRequests(
  supabase: SupabaseClient<Database>,
  receiverId: string
): Promise<number | null> {
  const { count, error } = await supabase
    .from("friendships")
    .select("*", { count: "exact", head: true })
    .eq("receiver_id", receiverId)
    .eq("status", "pending");

  if (error) {
    logger.error("Error fetching pending friend request count", { error });
    return null;
  }
  return count ?? 0;
}
