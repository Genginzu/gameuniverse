/**
 * Queries shared by the admin character taxonomies (genders, species): the
 * replacement of their translations. Listing lives in admin-taxonomy/.
 */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { quoteFilterValue } from "@/lib/utils/postgrestFilter";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TaxonomyClient = SupabaseClient<any>;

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
