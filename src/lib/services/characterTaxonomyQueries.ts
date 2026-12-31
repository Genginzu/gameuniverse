/**
 * Queries shared by the admin character taxonomies (genders, species): their
 * character counts and the replacement of their translations.
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { quoteFilterValue } from "@/lib/utils/postgrestFilter";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TaxonomyClient = SupabaseClient<any>;

export type CharacterTaxonomyColumn = "gender_id" | "species_id";

/**
 * One `head` count per id: reading the character rows instead stops at the
 * PostgREST 1000-row cap and under-counts.
 */
export async function countCharactersByTaxonomy(
  supabase: TaxonomyClient,
  column: CharacterTaxonomyColumn,
  ids: string[]
): Promise<Record<string, number>> {
  const entries = await Promise.all(
    ids.map(async (id) => {
      const { count, error } = await supabase
        .from("characters")
        .select("id", { count: "exact", head: true })
        .eq(column, id);
      if (error) logger.error("Error counting characters", { column, error });
      return [id, count ?? 0] as const;
    })
  );
  return Object.fromEntries(entries);
}

/** Removes the translations of `id` whose language is not in `keptLanguageCodes`. */
export function deleteStaleTranslations(
  supabase: TaxonomyClient,
  table: string,
  foreignKey: string,
  id: string,
  keptLanguageCodes: string[]
) {
  const kept = keptLanguageCodes.map(quoteFilterValue).join(",");
  return supabase.from(table).delete().eq(foreignKey, id).not("language_code", "in", `(${kept})`);
}
