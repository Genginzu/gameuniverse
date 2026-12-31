/**
 * One admin character gender by id (`/api/admin/genders/[id]`). Deleting a
 * gender sets `characters.gender_id` to null through the foreign key and
 * cascades to its translations.
 */
import "server-only";
import { logger } from "@/lib/logger";
import { deleteStaleTranslations } from "@/lib/services/characterTaxonomyQueries";
import {
  conflictFailure,
  errorFailure,
  notFoundFailure,
  succeed,
  type AdminGameResult,
  type AdminGamesClient,
} from "@/lib/services/admin-games/result";
import type { GenderFormData } from "@/lib/validations/admin-gender-form";
import type { AdminGenderListItem } from "@/types/admin-genders";

const GENDER_NOT_FOUND = "Gender not found";
const DETAIL_COLUMNS = "id, slug, igdb_id, gender_translations(gender_id, language_code, name)";

type AdminGenderDetail = AdminGenderListItem & { igdbId: number | null };

interface GenderDetailRow {
  id: string;
  slug: string;
  igdb_id: number | null;
  gender_translations: { language_code: string; name: string }[] | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = (supabase: AdminGamesClient) => supabase as any;

function toAdminGender(row: GenderDetailRow, characterCount: number | null): AdminGenderDetail {
  return {
    id: row.id,
    slug: row.slug,
    igdbId: row.igdb_id,
    characterCount: characterCount || 0,
    translations: (row.gender_translations || []).map((t) => ({
      language_code: t.language_code,
      name: t.name,
    })),
  };
}

function countGenderCharacters(supabase: AdminGamesClient, genderId: string) {
  return untyped(supabase)
    .from("characters")
    .select("id", { count: "exact", head: true })
    .eq("gender_id", genderId);
}

async function genderExists(supabase: AdminGamesClient, id: string): Promise<boolean> {
  const { data, error } = await untyped(supabase)
    .from("genders")
    .select("id")
    .eq("id", id)
    .single();
  return !error && !!data;
}

export async function getAdminGender(
  supabase: AdminGamesClient,
  id: string
): Promise<AdminGameResult<AdminGenderDetail>> {
  const { data: gender, error } = await untyped(supabase)
    .from("genders")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .single();
  if (error || !gender) return notFoundFailure(GENDER_NOT_FOUND);

  const { count, error: countError } = await countGenderCharacters(supabase, gender.id);
  if (countError) logger.error("Error counting gender characters", { error: countError });

  return succeed(toAdminGender(gender, count));
}

export async function updateAdminGender(
  supabase: AdminGamesClient,
  id: string,
  form: GenderFormData
): Promise<AdminGameResult<AdminGenderDetail>> {
  const db = untyped(supabase);
  if (!(await genderExists(supabase, id))) return notFoundFailure(GENDER_NOT_FOUND);

  const { error: updateError } = await db
    .from("genders")
    .update({ slug: form.slug, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (updateError) {
    if (updateError.code === "23505")
      return conflictFailure("A gender with this slug already exists");
    logger.error("Error updating gender", { error: updateError });
    return errorFailure("Failed to update gender");
  }

  const { error: upsertError } = await db.from("gender_translations").upsert(
    form.translations.map((t) => ({ gender_id: id, language_code: t.language_code, name: t.name })),
    { onConflict: "gender_id,language_code" }
  );
  if (upsertError) {
    logger.error("Error upserting gender translations", { error: upsertError });
    return errorFailure("Failed to update gender translations");
  }

  const { error: staleError } = await deleteStaleTranslations(
    db,
    "gender_translations",
    "gender_id",
    id,
    form.translations.map((t) => t.language_code)
  );
  if (staleError) {
    logger.error("Error removing gender translations", { error: staleError });
    return errorFailure("Failed to update gender translations");
  }

  const { data: updated, error: fetchError } = await db
    .from("genders")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .single();
  if (fetchError || !updated) return errorFailure("Failed to fetch updated gender");

  const { count } = await countGenderCharacters(supabase, id);
  return succeed(toAdminGender(updated, count));
}

export async function deleteAdminGender(
  supabase: AdminGamesClient,
  id: string
): Promise<AdminGameResult<{ characterCount: number }>> {
  const db = untyped(supabase);
  if (!(await genderExists(supabase, id))) return notFoundFailure(GENDER_NOT_FOUND);

  const { count, error: usageError } = await countGenderCharacters(supabase, id);
  if (usageError) logger.error("Error checking gender usage", { error: usageError });

  // gender_translations rows go with the gender (ON DELETE CASCADE), in the same statement.
  const { error: deleteError } = await db.from("genders").delete().eq("id", id);
  if (deleteError) {
    logger.error("Error deleting gender", { error: deleteError });
    return errorFailure("Failed to delete gender");
  }

  return succeed({ characterCount: count || 0 });
}
