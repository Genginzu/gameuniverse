/**
 * Name / role ordering of the admin character list.
 *
 * Both values live in `character_translations` (one row per language), which PostgREST
 * cannot use to order `characters`. The ids are therefore sorted here, on the same
 * translation the list displays, and only the requested page is fetched afterwards.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export interface ListTranslation {
  name: string;
  role: string | null;
  language_code: string;
}

export type TranslationSortField = "name" | "role";

/** PostgREST caps a response at 1000 rows: the id scan pages through them. */
const SCAN_BATCH = 1000;
const FALLBACK_LANGUAGE = "en";

const hasName = (translation: ListTranslation) => translation.name.trim().length > 0;

/** The translation shown for a character: locale, then English, then any named one. */
export function pickListTranslation(
  translations: ListTranslation[],
  locale: string
): ListTranslation | null {
  const named = translations.filter(hasName);
  return (
    named.find((t) => t.language_code === locale) ??
    named.find((t) => t.language_code === FALLBACK_LANGUAGE) ??
    named[0] ??
    translations[0] ??
    null
  );
}

interface ScannedCharacter {
  id: string;
  character_translations?: ListTranslation[];
}

async function scanCharacterTranslations(
  db: SupabaseClient,
  search: string
): Promise<ScannedCharacter[]> {
  const join = search ? "character_translations!inner" : "character_translations";
  const rows: ScannedCharacter[] = [];
  for (let from = 0; ; from += SCAN_BATCH) {
    let query = db.from("characters").select(`id, ${join}(name, role, language_code)`);
    if (search) query = query.ilike("character_translations.name", `%${search}%`);
    const { data, error } = await query.order("id").range(from, from + SCAN_BATCH - 1);
    if (error) throw error;
    const batch = (data as unknown as ScannedCharacter[] | null) ?? [];
    rows.push(...batch);
    if (batch.length < SCAN_BATCH) return rows;
  }
}

/** Empty values always sort last, whatever the direction. */
function compareSortValues(a: string, b: string, ascending: boolean, locale: string): number {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  const order = a.localeCompare(b, locale, { sensitivity: "base" });
  return ascending ? order : -order;
}

export interface TranslationSortOptions {
  search: string;
  field: TranslationSortField;
  ascending: boolean;
  locale: string;
  offset: number;
  limit: number;
}

/** Ids of the requested page ordered by a translated field, plus the total count. */
export async function findCharacterIdsByTranslation(
  db: SupabaseClient,
  { search, field, ascending, locale, offset, limit }: TranslationSortOptions
): Promise<{ ids: string[]; totalCount: number }> {
  const rows = await scanCharacterTranslations(db, search);
  const keyed = rows.map((row) => {
    const translation = pickListTranslation(row.character_translations ?? [], locale);
    return { id: row.id, value: (translation?.[field] ?? "").trim() };
  });
  keyed.sort(
    (a, b) =>
      compareSortValues(a.value, b.value, ascending, locale) || a.id.localeCompare(b.id)
  );
  return {
    ids: keyed.slice(offset, offset + limit).map((row) => row.id),
    totalCount: keyed.length,
  };
}
