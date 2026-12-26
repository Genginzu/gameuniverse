/** Gender, species and relationships of a character for its detail payload. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { pickTranslation, pickTranslationWithName } from "@/lib/utils/pickTranslation";
import { untypedTable } from "@/lib/utils/untypedTable";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

interface NamedRef {
  id: string;
  slug: string;
  name: string;
}

/** Gender / species ids, read apart so a missing migration only drops these fields. */
export async function fetchGenderSpeciesIds(
  supabase: Client,
  characterId: string
): Promise<{ genderId: string | null; speciesId: string | null } | null> {
  try {
    const { data } = await untypedTable(supabase, "characters")
      .select("gender_id, species_id")
      .eq("id", characterId)
      .single();
    if (!data) return null;
    const row = data as { gender_id: string | null; species_id: string | null };
    return { genderId: row.gender_id, speciesId: row.species_id };
  } catch {
    return null;
  }
}

async function fetchTranslatedRef(
  supabase: Client,
  table: "genders" | "species",
  id: string | null,
  locale: string
): Promise<NamedRef | undefined> {
  if (!id) return undefined;
  const translations = table === "genders" ? "gender_translations" : "species_translations";
  try {
    const { data } = await untypedTable(supabase, table)
      .select(`id, slug, ${translations}(language_code, name)`)
      .eq("id", id)
      .single();
    if (!data) return undefined;
    const row = data as Record<string, unknown> & { id: string; slug: string };
    const rows = row[translations] as { language_code: string; name: string }[];
    const translation = pickTranslation(rows, locale);
    return translation ? { id: row.id, slug: row.slug, name: translation.name } : undefined;
  } catch {
    return undefined;
  }
}

export function fetchGender(supabase: Client, genderId: string | null, locale: string) {
  return fetchTranslatedRef(supabase, "genders", genderId, locale);
}

export function fetchSpecies(supabase: Client, speciesId: string | null, locale: string) {
  return fetchTranslatedRef(supabase, "species", speciesId, locale);
}

interface RelationshipRow {
  id: string;
  relationship_type: string;
  description: string | null;
  related_character_id: string;
}

interface RelatedCharacterRow {
  id: string;
  slug: string;
  main_image: string | null;
  character_translations: Array<{ language_code: string; name: string; role: string | null }>;
}

export async function fetchRelationships(supabase: Client, characterId: string, locale: string) {
  const { data: rels } = await untypedTable(supabase, "character_relationships")
    .select("id, relationship_type, description, related_character_id")
    .eq("character_id", characterId);

  if (!rels || rels.length === 0) return [];

  const typedRels = rels as RelationshipRow[];
  const relatedIds = typedRels.map((r) => r.related_character_id);
  const { data: relatedCharsRaw } = await untypedTable(supabase, "characters")
    .select("id, slug, main_image, character_translations(name, role, language_code)")
    .in("id", relatedIds);

  const relatedChars = (relatedCharsRaw ?? []) as RelatedCharacterRow[];

  return typedRels
    .map((rel) => {
      const related = relatedChars.find((c) => c.id === rel.related_character_id);
      if (!related) return null;
      const t = pickTranslationWithName(related.character_translations, locale);
      return {
        id: rel.id,
        relatedCharacter: {
          id: related.id,
          slug: related.slug,
          name: t?.name || related.slug,
          mainImage: related.main_image,
          role: t?.role ?? null,
        },
        relationshipType: rel.relationship_type,
        description: rel.description,
      };
    })
    .filter(Boolean);
}
