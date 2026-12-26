/** Increments the view count of a character (`POST /api/characters/[slug]/views`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import type { ViewTrackingResult } from "@/types/view-tracking";

import { resolveCharacterId } from "./resolveCharacterId";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

/** `admin` runs the increment: the RPC is service_role only (migration 20261019000002). */
export async function trackCharacterView(
  supabase: Client,
  admin: Client,
  slug: string
): Promise<ViewTrackingResult> {
  const characterId = await resolveCharacterId(supabase, slug);
  if (!characterId) return "not_found";

  const { error } = await admin.rpc("increment_character_view_count", {
    p_character_id: characterId,
  });
  if (error) {
    logger.error("Error incrementing character view count", { slug, error });
    return "failed";
  }
  return "tracked";
}
