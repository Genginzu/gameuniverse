/** Favorite status of many characters at once (`POST /api/favorites/characters/batch-status`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { untypedTable } from "@/lib/utils/untypedTable";

/**
 * Maps each slug to whether `userId` favorited the character. A missing table
 * (PGRST205) yields an empty map; any other database error is thrown.
 */
export async function getCharacterFavoriteStatuses(
  supabase: SupabaseClient<Database>,
  userId: string,
  slugs: string[]
): Promise<Record<string, boolean>> {
  const { data: characters, error: charError } = await untypedTable(supabase, "characters")
    .select("id, slug")
    .in("slug", slugs);

  if (charError) {
    if (charError.code === "PGRST205") return {};
    throw charError;
  }

  const charRows = (characters ?? []) as unknown as { id: string; slug: string }[];
  if (charRows.length === 0) {
    return Object.fromEntries(slugs.map((slug) => [slug, false]));
  }

  const { data: favData, error: favError } = await untypedTable(supabase, "character_favorites")
    .select("character_id")
    .eq("user_id", userId)
    .in(
      "character_id",
      charRows.map((c) => c.id)
    );

  if (favError) {
    if (favError.code === "PGRST205") return {};
    throw favError;
  }

  const favSet = new Set(
    ((favData ?? []) as unknown as { character_id: string }[]).map((r) => r.character_id)
  );
  const statuses: Record<string, boolean> = {};
  for (const slug of slugs) {
    const row = charRows.find((c) => c.slug === slug);
    statuses[slug] = row ? favSet.has(row.id) : false;
  }
  return statuses;
}
