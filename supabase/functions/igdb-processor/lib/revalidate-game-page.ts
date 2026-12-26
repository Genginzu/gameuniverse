/**
 * Asks the Vercel app to refresh the ISR page of a game changed by a
 * webhook event. Game pages revalidate hourly; without this callback an
 * IGDB update would stay invisible for up to an hour.
 *
 * Best effort: a failed callback is logged and never fails the event, the
 * hourly revalidation still catches up.
 */

import { getSupabaseAdmin } from "../../_shared/supabase-admin.ts";
import { logger } from "../../_shared/logger.ts";
import { callVercel } from "../../_shared/vercel-callback.ts";

/** Reads the slug first: call it before deleting the game row. */
export async function getGameSlug(gameId: string): Promise<string | null> {
  const { data } = await getSupabaseAdmin().from("games").select("slug").eq("id", gameId).single();
  return (data?.slug as string | undefined) ?? null;
}

export async function revalidateGamePage(slug: string | null): Promise<void> {
  if (!slug) return;
  try {
    await callVercel("/api/internal/revalidate-games", { slugs: [slug] });
  } catch (error) {
    logger.warn("Game page revalidation callback failed", { slug, error });
  }
}
