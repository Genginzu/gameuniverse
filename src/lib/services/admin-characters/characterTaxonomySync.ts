/**
 * Syncs a character's gender or species from IGDB. The IGDB reference is
 * matched to the local row by `igdb_id`; a missing local row is created with
 * an English translation, as the bulk character importer does.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { IGDBService } from "@/lib/services/igdbService";

// The taxonomy tables are missing from the generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TaxonomyClient = SupabaseClient<any>;

export type CharacterTaxonomyKind = "gender" | "species";

const TAXONOMY = {
  gender: {
    igdbField: "character_gender",
    table: "genders",
    translationsTable: "gender_translations",
    foreignKey: "gender_id",
    characterColumn: "gender_id",
  },
  species: {
    igdbField: "character_species",
    table: "species",
    translationsTable: "species_translations",
    foreignKey: "species_id",
    characterColumn: "species_id",
  },
} as const;

function slugFromName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function ensureLocalTaxonomy(
  supabase: TaxonomyClient,
  kind: CharacterTaxonomyKind,
  ref: { id: number; name: string }
): Promise<string> {
  const config = TAXONOMY[kind];
  const { data: existing, error: lookupError } = await supabase
    .from(config.table)
    .select("id")
    .eq("igdb_id", ref.id)
    .maybeSingle();
  if (lookupError) throw new Error(`Failed to look up ${kind}: ${lookupError.message}`);
  if (existing) return (existing as { id: string }).id;

  const { data: created, error: insertError } = await supabase
    .from(config.table)
    .insert({ slug: slugFromName(ref.name) || `igdb-${ref.id}`, igdb_id: ref.id })
    .select("id")
    .single();
  if (insertError || !created) {
    throw new Error(`Failed to create ${kind} "${ref.name}": ${insertError?.message}`);
  }
  const createdId = (created as { id: string }).id;
  const { error: translationError } = await supabase
    .from(config.translationsTable)
    .insert({ [config.foreignKey]: createdId, language_code: "en", name: ref.name });
  if (translationError) {
    throw new Error(`Failed to translate ${kind} "${ref.name}": ${translationError.message}`);
  }
  return createdId;
}

/** Sets the character's gender or species to the one IGDB reports, or null if IGDB has none. */
export async function syncCharacterTaxonomy(
  supabase: TaxonomyClient,
  characterId: string,
  igdbId: number,
  kind: CharacterTaxonomyKind
): Promise<void> {
  const igdbCharacter = await IGDBService.getCharacterTaxonomy(igdbId);
  if (!igdbCharacter) throw new Error(`IGDB character ${igdbId} not found`);

  const config = TAXONOMY[kind];
  const ref = igdbCharacter[config.igdbField];
  const localId = ref ? await ensureLocalTaxonomy(supabase, kind, ref) : null;

  const { error } = await supabase
    .from("characters")
    .update({ [config.characterColumn]: localId, updated_at: new Date().toISOString() })
    .eq("id", characterId);
  if (error) throw new Error(`Failed to update character ${kind}: ${error.message}`);
}
