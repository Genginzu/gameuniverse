/** Reads and writes of IGDB-linked characters missing a bulk-importable image. */

import "server-only";

import { logger } from "@/lib/logger";

import type { BulkImportClient, BulkImportGame } from "./gameFieldGaps";

/**
 * Bulk field alias -> `characters` column, also the `character_field_overrides`
 * / attempts field name. IGDB has no character background, so only the image.
 */
export const CHARACTER_IMPORTABLE_FIELDS = {
  image: "main_image",
} as const;

export type CharacterBulkField = keyof typeof CHARACTER_IMPORTABLE_FIELDS;

export const isCharacterBulkField = (
  field: string | null | undefined
): field is CharacterBulkField =>
  Boolean(field && Object.prototype.hasOwnProperty.call(CHARACTER_IMPORTABLE_FIELDS, field));

/**
 * Missing-image counts, excluding characters an admin overrode or IGDB had
 * nothing for (migration 20270101000001). Needs the service-role client.
 */
export async function countMissingCharacterFields(
  supabase: BulkImportClient
): Promise<Record<CharacterBulkField, number>> {
  const { data, error } = await supabase.rpc("count_characters_missing_image");
  if (error) logger.warn("Bulk import character count failed", { error });
  return { image: Number(data ?? 0) };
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

/** A page of characters missing an image, most viewed first; null on failure. Service role. */
export async function listCharactersMissingImage(
  supabase: BulkImportClient,
  limit: number,
  offset: number
): Promise<{ games: BulkImportGame[]; total: number } | null> {
  const { data, error } = await supabase.rpc("list_characters_missing_image", {
    p_limit: limit,
    p_offset: offset,
  });
  if (error) {
    logger.error("Error fetching characters for bulk import", { error });
    return null;
  }

  const rows = data ?? [];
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
      coverImage: null,
      viewCount: c.view_count ?? 0,
      metascore: null,
    })),
    total: Number(rows[0]?.total ?? 0),
  };
}

/**
 * Characters missing an image in id order after `afterId` (keyset paging), with
 * the list exclusions. Throws on error so the caller does not mistake it for
 * "finished".
 */
export async function fetchCharactersMissingImagePage(
  supabase: BulkImportClient,
  afterId: string | null,
  pageSize: number
): Promise<Array<{ id: string; igdbId: number }>> {
  const { data, error } = await supabase.rpc("list_characters_missing_image_after", {
    p_after: afterId,
    p_limit: pageSize,
  });
  if (error) throw new Error(`Failed to list characters missing an image: ${error.message}`);

  return (data ?? []).map((c) => ({ id: c.id, igdbId: c.igdb_id }));
}

/**
 * Remembers that IGDB had no value for `field`, so the character leaves the
 * missing list without a placeholder value. Service role.
 */
export async function recordCharacterFieldAttempt(
  supabase: BulkImportClient,
  characterId: string,
  field: CharacterBulkField
): Promise<void> {
  const { error } = await supabase.from("character_bulk_import_attempts").upsert(
    {
      character_id: characterId,
      field: CHARACTER_IMPORTABLE_FIELDS[field],
      attempted_at: new Date().toISOString(),
    },
    { onConflict: "character_id,field" }
  );
  if (error) throw new Error(`Failed to record character bulk import attempt: ${error.message}`);
}
