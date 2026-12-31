/**
 * Records which IGDB-synchronizable character fields an admin changed by hand
 * (`character_field_overrides`), mirroring the games field tracking.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import type { CharacterPayload, CharacterTrackableField } from "@/types/admin-characters";

type TranslationValues = Omit<CharacterPayload["translations"][number], "language_code">;

/** The tracked values of a character as stored, before the admin save. */
export interface CharacterTrackedSnapshot {
  main_image: string | null;
  gender_id: string | null;
  species_id: string | null;
  translations: Array<{ language_code: string } & Partial<TranslationValues>>;
  games: Array<{ game_id: string; is_primary: boolean | null }>;
}

export const CHARACTER_TRACKED_SELECT = `
  main_image,
  gender_id,
  species_id,
  character_translations(language_code, name, role, description, biography, weapons),
  character_games(game_id, is_primary)
`;

const TRANSLATION_KEYS: Array<keyof TranslationValues> = [
  "name",
  "role",
  "description",
  "biography",
  "weapons",
];

const normalizeText = (value: string | null | undefined) => (value ?? "").trim();

function translationsKey(translations: CharacterTrackedSnapshot["translations"]): string {
  return translations
    .map((t) => [t.language_code, ...TRANSLATION_KEYS.map((key) => normalizeText(t[key]))])
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map((row) => row.join("\u0000"))
    .join("\u0001");
}

function gamesKey(games: CharacterTrackedSnapshot["games"]): string {
  return games
    .map((g) => `${g.game_id}:${g.is_primary ? 1 : 0}`)
    .sort()
    .join(",");
}

/** Trackable fields whose submitted value differs from the stored one. */
export function detectCharacterChangedFields(
  current: CharacterTrackedSnapshot,
  submitted: CharacterPayload
): CharacterTrackableField[] {
  const changed: CharacterTrackableField[] = [];
  if (translationsKey(current.translations) !== translationsKey(submitted.translations)) {
    changed.push("translations");
  }
  if (normalizeText(current.main_image) !== normalizeText(submitted.character.main_image)) {
    changed.push("main_image");
  }
  if ((current.gender_id ?? null) !== submitted.character.gender_id) changed.push("gender");
  if ((current.species_id ?? null) !== submitted.character.species_id) changed.push("species");
  if (gamesKey(current.games) !== gamesKey(submitted.games)) changed.push("games");
  return changed;
}

/** Non-critical: a tracking failure is logged and never fails the save. */
export async function trackCharacterFieldOverrides(
  supabase: SupabaseClient,
  characterId: string,
  userId: string | null,
  current: CharacterTrackedSnapshot,
  submitted: CharacterPayload
): Promise<void> {
  const changedFields = detectCharacterChangedFields(current, submitted);
  if (changedFields.length === 0) return;

  const now = new Date().toISOString();
  const { error } = await supabase.from("character_field_overrides").upsert(
    changedFields.map((field) => ({
      character_id: characterId,
      field_name: field,
      overridden_by: userId,
      overridden_at: now,
    })),
    { onConflict: "character_id,field_name" }
  );
  if (error) logger.warn("Character field tracking error (non-critical)", { error });
}
