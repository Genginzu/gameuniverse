/**
 * Admin listing and creation of character genders (`/api/admin/genders`).
 */
import "server-only";
import { logger } from "@/lib/logger";
import { listCharacterTaxonomy } from "@/lib/services/admin-taxonomy/listCharacterTaxonomy";
import {
  conflictFailure,
  errorFailure,
  succeed,
  type AdminGameResult,
  type AdminGamesClient,
} from "@/lib/services/admin-games/result";
import type { GenderFormData, GenderQueryParams } from "@/lib/validations/admin-gender-form";
import type { AdminGenderListItem } from "@/types/admin-genders";

// genders/gender_translations tables not in generated Supabase types
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = (supabase: AdminGamesClient) => supabase as any;

const GENDER_TABLES = {
  table: "genders",
  translationsTable: "gender_translations",
  foreignKey: "gender_id",
};

export async function listAdminGenders(
  supabase: AdminGamesClient,
  query: GenderQueryParams
): Promise<AdminGameResult<{ genders: AdminGenderListItem[]; totalCount: number }>> {
  const result = await listCharacterTaxonomy(untyped(supabase), GENDER_TABLES, query);
  if (!result.ok) return errorFailure(result.message);
  return succeed({ genders: result.items, totalCount: result.totalCount });
}

export async function createAdminGender(
  supabase: AdminGamesClient,
  form: GenderFormData
): Promise<AdminGameResult<AdminGenderListItem>> {
  const { slug, translations } = form;
  const db = untyped(supabase);
  const { data: gender, error: genderError } = await db
    .from("genders")
    .insert({ slug })
    .select("id, slug")
    .single();

  if (genderError) {
    if (genderError.code === "23505")
      return conflictFailure("A gender with this slug already exists");
    logger.error("Error creating gender", { error: genderError });
    return errorFailure("Failed to create gender");
  }

  const { error: translationError } = await db.from("gender_translations").insert(
    translations.map((t) => ({
      gender_id: gender.id,
      language_code: t.language_code,
      name: t.name,
    }))
  );

  if (translationError) {
    logger.error("Error creating gender translations", { error: translationError });
    await db.from("genders").delete().eq("id", gender.id);
    return errorFailure("Failed to create gender translations");
  }

  return succeed({
    id: gender.id,
    slug: gender.slug,
    characterCount: 0,
    translations: translations.map((t) => ({ language_code: t.language_code, name: t.name })),
  });
}
