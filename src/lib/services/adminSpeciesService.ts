/**
 * Admin listing and creation of character species (`/api/admin/species`).
 * The species tables are missing from the generated Supabase types.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { listCharacterTaxonomy } from "@/lib/services/admin-taxonomy/listCharacterTaxonomy";
import type { SpeciesFormData, SpeciesQueryParams } from "@/lib/validations/admin-species-form";
import type { AdminSpeciesListItem } from "@/types/admin-species";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SpeciesClient = SupabaseClient<any>;

export type SpeciesWriteFailure =
  { status: "not_found" } | { status: "conflict" } | { status: "failed"; message: string };

export function toSpeciesTranslations(rows: { language_code: string; name: string }[] | null) {
  return (rows || []).map((t) => ({ language_code: t.language_code, name: t.name }));
}

const SPECIES_TABLES = {
  table: "species",
  translationsTable: "species_translations",
  foreignKey: "species_id",
};

export async function listAdminSpecies(
  supabase: SpeciesClient,
  query: SpeciesQueryParams
): Promise<
  { ok: true; species: AdminSpeciesListItem[]; totalCount: number } | { ok: false; message: string }
> {
  const result = await listCharacterTaxonomy(supabase, SPECIES_TABLES, query);
  if (!result.ok) return result;
  return { ok: true, species: result.items, totalCount: result.totalCount };
}

/** Creates the species then its translations; removes the species if translations fail. */
export async function createAdminSpecies(
  supabase: SpeciesClient,
  form: SpeciesFormData
): Promise<
  | { status: "created"; species: AdminSpeciesListItem }
  | Exclude<SpeciesWriteFailure, { status: "not_found" }>
> {
  const { data: species, error: speciesError } = await supabase
    .from("species")
    .insert({ slug: form.slug })
    .select("id, slug")
    .single();
  if (speciesError) {
    if (speciesError.code === "23505") return { status: "conflict" };
    logger.error("Error creating species", { error: speciesError });
    return { status: "failed", message: "Failed to create species" };
  }

  const created = species as { id: string; slug: string };
  const translationRows = form.translations.map((t) => ({
    species_id: created.id,
    language_code: t.language_code,
    name: t.name,
  }));
  const { error: translationError } = await supabase
    .from("species_translations")
    .insert(translationRows);
  if (translationError) {
    logger.error("Error creating species translations", { error: translationError });
    await supabase.from("species").delete().eq("id", created.id);
    return { status: "failed", message: "Failed to create species translations" };
  }

  return {
    status: "created",
    species: {
      id: created.id,
      slug: created.slug,
      characterCount: 0,
      translations: toSpeciesTranslations(form.translations),
    },
  };
}
