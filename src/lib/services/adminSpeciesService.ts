/**
 * Admin listing and creation of character species (`/api/admin/species`).
 * The species tables are missing from the generated Supabase types.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { SpeciesFormData, SpeciesQueryParams } from "@/lib/validations/admin-species-form";
import type { AdminSpeciesListItem } from "@/types/admin-species";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SpeciesClient = SupabaseClient<any>;

export type SpeciesWriteFailure =
  | { status: "not_found" }
  | { status: "conflict" }
  | { status: "failed"; message: string };

interface SearchableQuery<T> {
  or(filters: string): T;
  ilike(column: string, pattern: string): T;
}

interface SpeciesRow {
  id: string;
  slug: string;
  species_translations: { species_id: string; language_code: string; name: string }[];
}

export function toSpeciesTranslations(rows: { language_code: string; name: string }[] | null) {
  return (rows || []).map((t) => ({ language_code: t.language_code, name: t.name }));
}

async function findSpeciesIdsByName(supabase: SpeciesClient, search: string, locale: string) {
  const { data } = await untypedTable(supabase, "species_translations")
    .select("species_id")
    .eq("language_code", locale)
    .ilike("name", `%${search.trim()}%`);
  return ((data || []) as { species_id: string }[]).map((t) => t.species_id).filter(Boolean);
}

async function countCharactersBySpecies(supabase: SpeciesClient, speciesIds: string[]) {
  if (speciesIds.length === 0) return {} as Record<string, number>;
  const { data } = await untypedTable(supabase, "characters")
    .select("species_id")
    .in("species_id", speciesIds);
  return ((data || []) as { species_id: string | null }[]).reduce(
    (acc, c) => {
      if (c.species_id) acc[c.species_id] = (acc[c.species_id] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
}

/** The name sort is applied after fetching, then paginated in memory. */
export async function listAdminSpecies(
  supabase: SpeciesClient,
  query: SpeciesQueryParams
): Promise<
  | { ok: true; species: AdminSpeciesListItem[]; totalCount: number }
  | { ok: false; message: string }
> {
  const { page, limit, search, sort_by, sort_order, locale } = query;
  const offset = (page - 1) * limit;
  const searchSpeciesIds = search?.trim()
    ? await findSpeciesIdsByName(supabase, search, locale)
    : null;

  const applySearchFilter = <T extends SearchableQuery<T>>(dbQuery: T): T => {
    if (!search?.trim()) return dbQuery;
    if (searchSpeciesIds && searchSpeciesIds.length > 0) {
      return dbQuery.or(
        `${ilikeAnyFilter(["slug"], search)},id.in.(${searchSpeciesIds.join(",")})`
      );
    }
    return dbQuery.ilike("slug", `%${search.trim()}%`);
  };

  const { count: totalCount, error: countError } = await applySearchFilter(
    untypedTable(supabase, "species").select("id", { count: "exact", head: true })
  );
  if (countError) {
    logger.error("Error counting species", { error: countError });
    return { ok: false, message: "Failed to count species" };
  }

  let dataQuery = applySearchFilter(
    untypedTable(supabase, "species").select(
      "id, slug, species_translations(species_id, language_code, name)"
    )
  );
  if (sort_by === "slug") {
    dataQuery = dataQuery.order("slug", { ascending: sort_order === "asc" });
    dataQuery = dataQuery.range(offset, offset + limit - 1);
  }
  const { data: speciesRaw, error: dataError } = await dataQuery;
  if (dataError) {
    logger.error("Error fetching species", { error: dataError });
    return { ok: false, message: "Failed to fetch species" };
  }

  const rows = (speciesRaw || []) as SpeciesRow[];
  const characterCounts = await countCharactersBySpecies(
    supabase,
    rows.map((s) => s.id)
  );
  let species = rows.map((s) => ({
    id: s.id,
    slug: s.slug,
    characterCount: characterCounts[s.id] || 0,
    translations: toSpeciesTranslations(s.species_translations),
  }));
  if (sort_by === "name") {
    species.sort((a, b) => {
      const nameA = a.translations.find((t) => t.language_code === locale)?.name || a.slug;
      const nameB = b.translations.find((t) => t.language_code === locale)?.name || b.slug;
      const comparison = nameA.localeCompare(nameB);
      return sort_order === "asc" ? comparison : -comparison;
    });
    species = species.slice(offset, offset + limit);
  }
  return { ok: true, species, totalCount: totalCount || 0 };
}

/** Creates the species then its translations; removes the species if translations fail. */
export async function createAdminSpecies(
  supabase: SpeciesClient,
  form: SpeciesFormData
): Promise<
  | { status: "created"; species: AdminSpeciesListItem }
  | Exclude<SpeciesWriteFailure, { status: "not_found" }>
> {
  const { data: species, error: speciesError } = await untypedTable(supabase, "species")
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
  const { error: translationError } = await untypedTable(supabase, "species_translations").insert(
    translationRows
  );
  if (translationError) {
    logger.error("Error creating species translations", { error: translationError });
    await untypedTable(supabase, "species").delete().eq("id", created.id);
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
