/** Admin read, update and delete of one character species (`/api/admin/species/[id]`). */

import "server-only";

import { logger } from "@/lib/logger";
import { deleteStaleTranslations } from "@/lib/services/characterTaxonomyQueries";
import {
  type SpeciesClient,
  type SpeciesWriteFailure,
  toSpeciesTranslations,
} from "@/lib/services/adminSpeciesService";
import type { SpeciesFormData } from "@/lib/validations/admin-species-form";
import type { AdminSpeciesListItem } from "@/types/admin-species";

export type AdminSpeciesDetail = AdminSpeciesListItem & { igdbId: number | null };

interface SpeciesDetailRow {
  id: string;
  slug: string;
  igdb_id: number | null;
  species_translations: { language_code: string; name: string }[] | null;
}

const DETAIL_COLUMNS = "id, slug, igdb_id, species_translations(species_id, language_code, name)";

async function fetchSpeciesRow(supabase: SpeciesClient, id: string) {
  const { data, error } = await supabase
    .from("species")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .single();
  return error || !data ? null : (data as SpeciesDetailRow);
}

async function countSpeciesCharacters(supabase: SpeciesClient, speciesId: string) {
  return supabase
    .from("characters")
    .select("id", { count: "exact", head: true })
    .eq("species_id", speciesId);
}

async function speciesExists(supabase: SpeciesClient, id: string) {
  const { data, error } = await supabase.from("species").select("id").eq("id", id).single();
  return !error && !!data;
}

function toDetail(row: SpeciesDetailRow, characterCount: number): AdminSpeciesDetail {
  return {
    id: row.id,
    slug: row.slug,
    igdbId: row.igdb_id,
    characterCount,
    translations: toSpeciesTranslations(row.species_translations),
  };
}

export async function getAdminSpecies(
  supabase: SpeciesClient,
  id: string
): Promise<AdminSpeciesDetail | null> {
  const species = await fetchSpeciesRow(supabase, id);
  if (!species) return null;
  const { count, error } = await countSpeciesCharacters(supabase, species.id);
  if (error) logger.error("Error counting species characters", { error });
  return toDetail(species, count || 0);
}

export async function updateAdminSpecies(
  supabase: SpeciesClient,
  id: string,
  form: SpeciesFormData
): Promise<{ status: "updated"; species: AdminSpeciesDetail } | SpeciesWriteFailure> {
  if (!(await speciesExists(supabase, id))) return { status: "not_found" };

  const { error: updateError } = await supabase
    .from("species")
    .update({ slug: form.slug, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (updateError) {
    if (updateError.code === "23505") return { status: "conflict" };
    logger.error("Error updating species", { error: updateError });
    return { status: "failed", message: "Failed to update species" };
  }

  const translationRows = form.translations.map((t) => ({
    species_id: id,
    language_code: t.language_code,
    name: t.name,
  }));
  const { error: upsertError } = await supabase
    .from("species_translations")
    .upsert(translationRows, { onConflict: "species_id,language_code" });
  if (upsertError) {
    logger.error("Error upserting species translations", { error: upsertError });
    return { status: "failed", message: "Failed to update species translations" };
  }

  const { error: staleError } = await deleteStaleTranslations(
    supabase,
    "species_translations",
    "species_id",
    id,
    form.translations.map((t) => t.language_code)
  );
  if (staleError) {
    logger.error("Error removing species translations", { error: staleError });
    return { status: "failed", message: "Failed to update species translations" };
  }

  const updated = await fetchSpeciesRow(supabase, id);
  if (!updated) return { status: "failed", message: "Failed to fetch updated species" };
  const { count } = await countSpeciesCharacters(supabase, id);
  return { status: "updated", species: toDetail(updated, count || 0) };
}

/**
 * characters.species_id is ON DELETE SET NULL and species_translations is ON
 * DELETE CASCADE, so one delete removes the species and its translations.
 */
export async function deleteAdminSpecies(
  supabase: SpeciesClient,
  id: string
): Promise<
  | { status: "deleted"; characterCount: number }
  | Exclude<SpeciesWriteFailure, { status: "conflict" }>
> {
  if (!(await speciesExists(supabase, id))) return { status: "not_found" };

  const { count: characterCount, error: usageError } = await countSpeciesCharacters(supabase, id);
  if (usageError) logger.error("Error checking species usage", { error: usageError });

  const { error: deleteError } = await supabase.from("species").delete().eq("id", id);
  if (deleteError) {
    logger.error("Error deleting species", { error: deleteError });
    return { status: "failed", message: "Failed to delete species" };
  }
  return { status: "deleted", characterCount: characterCount || 0 };
}
