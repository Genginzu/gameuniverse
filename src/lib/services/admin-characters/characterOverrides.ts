/** Fields an admin edited by hand on a character (`/api/admin/characters/[id]/overrides`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";

export type CharacterOverridesResult =
  { ok: true; overrides: unknown[] } | { ok: false; message: string };

export async function listCharacterOverrides(
  supabase: SupabaseClient,
  characterId: string
): Promise<CharacterOverridesResult> {
  const { data, error } = await supabase
    .from("character_field_overrides")
    .select("id, character_id, field_name, overridden_by, overridden_at")
    .eq("character_id", characterId);

  if (error) {
    logger.error("Error fetching character overrides", { error });
    return { ok: false, message: `Failed to fetch overrides: ${error.message}` };
  }
  return { ok: true, overrides: data ?? [] };
}
