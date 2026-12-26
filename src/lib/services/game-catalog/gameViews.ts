/** Increments the view count of a game (`POST /api/games/[slug]/views`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import type { ViewTrackingResult } from "@/types/view-tracking";

import { resolveGameId } from "./lookupGame";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

/** `admin` runs the increment: the RPC is service_role only (migration 20261019000002). */
export async function trackGameView(
  supabase: Client,
  admin: Client,
  slug: string
): Promise<ViewTrackingResult> {
  const gameId = await resolveGameId(supabase, slug);
  if (!gameId) return "not_found";

  const { error } = await admin.rpc("increment_game_view_count", { p_game_id: gameId });
  if (error) {
    logger.error("Error incrementing game view count", { slug, error });
    return "failed";
  }
  return "tracked";
}
