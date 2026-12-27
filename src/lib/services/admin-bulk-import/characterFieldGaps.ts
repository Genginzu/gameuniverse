/** Reads and writes of IGDB-linked characters missing a bulk-importable image. */

import "server-only";

import { logger } from "@/lib/logger";

import type { BulkImportClient } from "./gameFieldGaps";

export const CHARACTER_IMPORTABLE_FIELDS: Record<string, string> = {
  image: "main_image",
  background: "background_image",
};

export const isCharacterBulkField = (field: string | null | undefined): field is string =>
  Boolean(field && CHARACTER_IMPORTABLE_FIELDS[field]);

export async function countMissingCharacterFields(
  supabase: BulkImportClient
): Promise<Record<string, number>> {
  const entries = await Promise.all(
    Object.entries(CHARACTER_IMPORTABLE_FIELDS).map(async ([key, column]) => {
      const { count, error } = await supabase
        .from("characters")
        .select("id", { count: "exact", head: true })
        .not("igdb_id", "is", null)
        .is(column, null);
      if (error) logger.warn(`Bulk import character count failed for ${key}`, { error });
      return [key, count ?? 0] as const;
    })
  );
  return Object.fromEntries(entries);
}

async function fetchEnglishNames(supabase: BulkImportClient, characterIds: string[]) {
  if (characterIds.length === 0) return {};
  const { data: translations } = await supabase
    .from("character_translations")
    .select("character_id, name")
    .in("character_id", characterIds)
    .eq("language_code", "en");
  return translations
    ? (Object.fromEntries(translations.map((t) => [t.character_id, t.name])) as Record<
        string,
        string
      >)
    : {};
}

/** A page of characters missing `field`, shaped like the bulk-import games list; null on failure. */
export async function listCharactersMissingField(
  supabase: BulkImportClient,
  field: string,
  limit: number,
  offset: number
) {
  const { data, count, error } = await supabase
    .from("characters")
    .select("id, slug, igdb_id, main_image, view_count", { count: "exact" })
    .not("igdb_id", "is", null)
    .is(CHARACTER_IMPORTABLE_FIELDS[field], null)
    .order("view_count", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) {
    logger.error("Error fetching characters for bulk import", { field, error });
    return null;
  }

  const rows = data || [];
  const names = await fetchEnglishNames(
    supabase,
    rows.map((c) => c.id)
  );
  return {
    games: rows.map((c) => ({
      id: c.id,
      slug: c.slug,
      igdbId: c.igdb_id,
      title: names[c.id] || c.slug,
      coverImage: c.main_image,
      viewCount: c.view_count ?? 0,
      metascore: null,
    })),
    total: count ?? 0,
  };
}

/** Characters missing `field` in id order after `afterId` (keyset paging); throws on error. */
export async function fetchCharactersMissingFieldPage(
  supabase: BulkImportClient,
  field: string,
  afterId: string | null,
  pageSize: number
): Promise<Array<{ id: string; igdbId: number }>> {
  let query = supabase
    .from("characters")
    .select("id, igdb_id")
    .not("igdb_id", "is", null)
    .is(CHARACTER_IMPORTABLE_FIELDS[field], null);
  if (afterId) query = query.gt("id", afterId);

  const { data, error } = await query.order("id", { ascending: true }).limit(pageSize);
  if (error) throw new Error(`Failed to list characters missing ${field}: ${error.message}`);

  return (data ?? [])
    .filter((c): c is { id: string; igdb_id: number } => c.igdb_id !== null)
    .map((c) => ({ id: c.id, igdbId: c.igdb_id }));
}

export async function applyCharacterFieldFallback(
  supabase: BulkImportClient,
  characterId: string,
  column: string,
  fallback: string
): Promise<void> {
  await supabase
    .from("characters")
    // @ts-expect-error column is dynamic; the caller guarantees a valid characters column
    .update({ [column]: fallback })
    .eq("id", characterId)
    .is(column, null);
}
