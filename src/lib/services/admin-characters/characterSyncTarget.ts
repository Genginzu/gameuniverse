/** Lookup of the character an admin IGDB sync targets (`/api/admin/characters/[id]/sync`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export interface CharacterSyncTarget {
  id: string;
  igdb_id: number | null;
  slug: string;
}

export async function findCharacterSyncTarget(
  supabase: SupabaseClient,
  characterId: string
): Promise<CharacterSyncTarget | null> {
  const { data, error } = await supabase
    .from("characters")
    .select("id, igdb_id, slug")
    .eq("id", characterId)
    .single();
  return error || !data ? null : (data as CharacterSyncTarget);
}
