/** Backlog priority and manual ordering of the caller's library games. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { untypedTable } from "@/lib/utils/untypedTable";

type Client = SupabaseClient<Database>;

/** Sets the priority of a library game: "not_found" when the game is not in the library. */
export async function updateBacklogPriority(
  supabase: Client,
  userId: string,
  gameId: string,
  priority: number
): Promise<"ok" | "not_found" | "error"> {
  const { data, error } = await untypedTable(supabase, "user_library")
    .update({ priority })
    .eq("user_id", userId)
    .eq("game_id", gameId)
    .select("id")
    .maybeSingle();

  if (error) {
    logger.error("Error updating backlog priority", { error });
    return "error";
  }
  return data ? "ok" : "not_found";
}

async function reorderRowByRow(
  supabase: Client,
  userId: string,
  orderedGameIds: string[]
): Promise<boolean> {
  const results = await Promise.all(
    orderedGameIds.map((gameId, index) =>
      untypedTable(supabase, "user_library")
        .update({ backlog_position: index })
        .eq("user_id", userId)
        .eq("game_id", gameId)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    logger.error("Error reordering backlog (fallback)", { error: failed.error });
    return false;
  }
  return true;
}

/**
 * Persists the drag-and-drop order (index = backlog_position) through the
 * transactional RPC, or row by row when the RPC is not deployed.
 */
export async function reorderBacklog(
  supabase: Client,
  userId: string,
  orderedGameIds: string[]
): Promise<boolean> {
  // The RPC is not yet in the generated Database types, so call it untyped.
  const untypedClient = supabase as unknown as {
    rpc(fn: string, args: Record<string, unknown>): Promise<{ error: { code?: string } | null }>;
  };
  const { error } = await untypedClient.rpc("reorder_backlog", {
    user_uuid: userId,
    ordered_game_ids: orderedGameIds,
  });

  if (!error) return true;
  if (error.code === "PGRST202" || error.code === "42883") {
    logger.warn("reorder_backlog RPC not found - falling back to per-row updates");
    return reorderRowByRow(supabase, userId, orderedGameIds);
  }
  logger.error("Error reordering backlog", { error });
  return false;
}
