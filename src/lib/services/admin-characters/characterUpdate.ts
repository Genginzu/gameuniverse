import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { characterFormToPayload } from "@/lib/utils/character-form-utils";
import { logger } from "@/lib/logger";
import { revalidateCharacterPages } from "@/lib/isr/revalidatePages";
import type { AdminCharacterFormData } from "@/lib/validations/admin-character-form";
import type { CharacterPayload } from "@/types/admin-characters";
import {
  CHARACTER_TRACKED_SELECT,
  trackCharacterFieldOverrides,
  type CharacterTrackedSnapshot,
} from "@/lib/services/admin-characters/trackCharacterFieldOverrides";

export type CharacterUpdateResult =
  | { status: "ok" }
  | { status: "not_found" }
  | { status: "duplicate_slug" }
  | { status: "failed"; error: string };

// Relation tables are chosen at runtime, which the typed client can't express
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CharacterDb = any;

interface ExistingCharacterRow {
  main_image: string | null;
  gender_id: string | null;
  species_id: string | null;
  character_translations?: CharacterTrackedSnapshot["translations"];
  character_games?: CharacterTrackedSnapshot["games"];
}

function toTrackedSnapshot(row: ExistingCharacterRow): CharacterTrackedSnapshot {
  return {
    main_image: row.main_image,
    gender_id: row.gender_id,
    species_id: row.species_id,
    translations: row.character_translations ?? [],
    games: row.character_games ?? [],
  };
}

interface RelationReplacement {
  table: string;
  rows: Array<Record<string, unknown>>;
  logMessage: string;
  errorMessage: string;
}

function buildRelationReplacements(
  characterId: string,
  payload: CharacterPayload
): RelationReplacement[] {
  return [
    {
      table: "character_translations",
      rows: payload.translations.map((t) => ({ ...t, character_id: characterId })),
      logMessage: "Error updating translations",
      errorMessage: "Failed to update translations",
    },
    {
      table: "character_games",
      rows: payload.games.map((g) => ({ ...g, character_id: characterId })),
      logMessage: "Error updating game relations",
      errorMessage: "Failed to update game relations",
    },
    {
      table: "character_media",
      rows: payload.media.map((m) => ({ ...m, character_id: characterId })),
      logMessage: "Error updating media",
      errorMessage: "Failed to update media",
    },
    {
      table: "character_relationships",
      rows: payload.relationships.map((r) => ({ ...r, character_id: characterId })),
      logMessage: "Error updating relationships",
      errorMessage: "Failed to update relationships",
    },
    {
      table: "character_character_roles",
      rows: payload.role_ids.map((role_id) => ({ character_id: characterId, role_id })),
      logMessage: "Error updating role associations",
      errorMessage: "Failed to update role associations",
    },
  ];
}

/** Deletes then re-inserts each relation table in order; stops at the first insert failure. */
async function replaceRelations(
  db: CharacterDb,
  characterId: string,
  payload: CharacterPayload
): Promise<string | null> {
  for (const { table, rows, logMessage, errorMessage } of buildRelationReplacements(
    characterId,
    payload
  )) {
    await db.from(table).delete().eq("character_id", characterId);

    if (rows.length === 0) continue;

    const { error } = await db.from(table).insert(rows);
    if (error) {
      logger.error(logMessage, { error });
      return errorMessage;
    }
  }
  return null;
}

/** Full update with relation replacement. */
export async function updateAdminCharacter(
  characterId: string,
  form: AdminCharacterFormData,
  userId: string | null
): Promise<CharacterUpdateResult> {
  const payload = characterFormToPayload(form);
  const supabase = await createRouteHandlerClient();
  const db = supabase as CharacterDb;

  const { data: existing, error: checkError } = await db
    .from("characters")
    .select(`id, slug, ${CHARACTER_TRACKED_SELECT}`)
    .eq("id", characterId)
    .single();

  if (checkError || !existing) return { status: "not_found" };
  const snapshot = toTrackedSnapshot(existing);

  const { error: updateError } = await db
    .from("characters")
    .update({
      slug: payload.character.slug,
      main_image: payload.character.main_image,
      background_image: payload.character.background_image,
      background_color: payload.character.background_color,
      gender_id: payload.character.gender_id,
      species_id: payload.character.species_id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", characterId);

  if (updateError) {
    if (updateError.code === "23505") return { status: "duplicate_slug" };

    logger.error("Error updating character", { error: updateError });
    return { status: "failed", error: "Failed to update character" };
  }

  const relationError = await replaceRelations(db, characterId, payload);
  if (relationError) return { status: "failed", error: relationError };

  await trackCharacterFieldOverrides(supabase, characterId, userId, snapshot, payload);

  // The old slug too: a renamed character leaves its previous page cached.
  revalidateCharacterPages([existing.slug, payload.character.slug]);

  return { status: "ok" };
}
