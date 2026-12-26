/** Creation of a character and its relations (`POST /api/admin/characters`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import type { CharacterPayload } from "@/types/admin-characters";

export type CharacterCreateResult =
  | { status: "created"; character: { id: string; slug: string } }
  | { status: "slug_taken" }
  | { status: "failed" }
  | { status: "relations_failed"; details: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

async function insertRows(db: Db, table: string, rows: object[], label: string) {
  if (rows.length === 0) return;
  const { error } = await db.from(table).insert(rows);
  if (error) throw new Error(`Failed to create ${label}: ${error.message}`);
}

async function insertRelations(db: Db, characterId: string, payload: CharacterPayload) {
  const withId = <T extends object>(rows: T[]) =>
    rows.map((row) => ({ ...row, character_id: characterId }));
  await insertRows(db, "character_translations", withId(payload.translations), "translations");
  await insertRows(db, "character_games", withId(payload.games), "game relations");
  await insertRows(db, "character_media", withId(payload.media), "media");
  await insertRows(db, "character_relationships", withId(payload.relationships), "relationships");
  await insertRows(
    db,
    "character_character_roles",
    payload.role_ids.map((role_id) => ({ character_id: characterId, role_id })),
    "role associations"
  );
}

/** Inserts the character, then its relations; the character is deleted if a relation fails. */
export async function createAdminCharacter(
  supabase: SupabaseClient,
  payload: CharacterPayload
): Promise<CharacterCreateResult> {
  // Character tables are not yet in generated Supabase types (database.types.ts)
  const db: Db = supabase;
  const { data: created, error: charError } = await db
    .from("characters")
    .insert([
      {
        slug: payload.character.slug,
        main_image: payload.character.main_image,
        background_image: payload.character.background_image,
        background_color: payload.character.background_color,
        gender_id: payload.character.gender_id,
        species_id: payload.character.species_id,
      },
    ])
    .select("id, slug")
    .single();

  if (charError) {
    if (charError.code === "23505") return { status: "slug_taken" };
    logger.error("Error creating character", { error: charError });
    return { status: "failed" };
  }

  try {
    await insertRelations(db, created.id, payload);
  } catch (relatedDataError) {
    logger.error("Error creating related data", { error: relatedDataError });
    await db.from("characters").delete().eq("id", created.id);
    return { status: "relations_failed", details: String(relatedDataError) };
  }
  return { status: "created", character: { id: created.id, slug: created.slug } };
}
