/** Id, slug, name and image of a batch of characters (admin pickers). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import {
  pickListTranslation,
  type ListTranslation,
} from "@/lib/services/admin-characters/characterListSort";
import type { AvailableCharacter } from "@/types/admin-characters";

interface SummaryRow {
  id: string;
  slug: string;
  main_image: string | null;
  character_translations?: ListTranslation[];
}

/** Summaries in the order of `ids`; unknown ids are left out. */
export async function loadCharacterSummaries(
  supabase: SupabaseClient,
  ids: string[],
  locale: string
): Promise<AvailableCharacter[] | null> {
  const { data, error } = await supabase
    .from("characters")
    .select("id, slug, main_image, character_translations(name, role, language_code)")
    .in("id", ids);
  if (error) {
    logger.error("Error loading character summaries", { error });
    return null;
  }

  const byId = new Map(((data as unknown as SummaryRow[] | null) ?? []).map((r) => [r.id, r]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    const translation = pickListTranslation(row.character_translations ?? [], locale);
    return [{ id, slug: row.slug, name: translation?.name || row.slug, mainImage: row.main_image }];
  });
}
