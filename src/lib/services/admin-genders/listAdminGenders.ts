/**
 * Admin listing and creation of character genders (`/api/admin/genders`). A
 * name sort cannot run on the nested translations, so it sorts in memory.
 */
import "server-only";
import { logger } from "@/lib/logger";
import { ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import {
  conflictFailure,
  errorFailure,
  succeed,
  type AdminGameResult,
  type AdminGamesClient,
} from "@/lib/services/admin-games/result";
import type { GenderFormData, GenderQueryParams } from "@/lib/validations/admin-gender-form";
import type { AdminGenderListItem } from "@/types/admin-genders";

interface GenderRow {
  id: string;
  slug: string;
  gender_translations: { gender_id: string; language_code: string; name: string }[];
}

// genders/gender_translations/characters tables not in generated Supabase types
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = (supabase: AdminGamesClient) => supabase as any;

async function findGenderIdsByName(supabase: AdminGamesClient, search: string, locale: string) {
  const { data } = await untyped(supabase)
    .from("gender_translations")
    .select("gender_id")
    .eq("language_code", locale)
    .ilike("name", `%${search.trim()}%`);
  return (data || []).map((t: { gender_id: string }) => t.gender_id).filter(Boolean) as string[];
}

async function countCharactersByGender(supabase: AdminGamesClient, genderIds: string[]) {
  if (genderIds.length === 0) return {} as Record<string, number>;
  const { data } = await untyped(supabase)
    .from("characters")
    .select("gender_id")
    .in("gender_id", genderIds);
  return ((data || []) as { gender_id: string | null }[]).reduce(
    (acc, row) => {
      if (row.gender_id) acc[row.gender_id] = (acc[row.gender_id] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
}

function sortByTranslatedName(genders: AdminGenderListItem[], query: GenderQueryParams) {
  genders.sort((a, b) => {
    const nameA = a.translations.find((t) => t.language_code === query.locale)?.name || a.slug;
    const nameB = b.translations.find((t) => t.language_code === query.locale)?.name || b.slug;
    const comparison = nameA.localeCompare(nameB);
    return query.sort_order === "asc" ? comparison : -comparison;
  });
}

export async function listAdminGenders(
  supabase: AdminGamesClient,
  query: GenderQueryParams
): Promise<AdminGameResult<{ genders: AdminGenderListItem[]; totalCount: number }>> {
  const { page, limit, search, sort_by, sort_order, locale } = query;
  const db = untyped(supabase);
  const offset = (page - 1) * limit;
  const searchIds = search?.trim() ? await findGenderIdsByName(supabase, search, locale) : null;

  const applySearchFilter = (dbQuery: ReturnType<typeof db.from>) => {
    if (!search?.trim()) return dbQuery;
    if (searchIds && searchIds.length > 0) {
      return dbQuery.or(`${ilikeAnyFilter(["slug"], search)},id.in.(${searchIds.join(",")})`);
    }
    return dbQuery.ilike("slug", `%${search.trim()}%`);
  };

  const { count: totalCount, error: countError } = await applySearchFilter(
    db.from("genders").select("id", { count: "exact", head: true })
  );
  if (countError) {
    logger.error("Error counting genders", { error: countError });
    return errorFailure("Failed to count genders");
  }

  let dataQuery = applySearchFilter(
    db.from("genders").select("id, slug, gender_translations(gender_id, language_code, name)")
  );
  if (sort_by === "slug") {
    dataQuery = dataQuery
      .order("slug", { ascending: sort_order === "asc" })
      .range(offset, offset + limit - 1);
  }

  const { data, error: dataError } = await dataQuery;
  if (dataError) {
    logger.error("Error fetching genders", { error: dataError });
    return errorFailure("Failed to fetch genders");
  }

  const rows = (data || []) as GenderRow[];
  const characterCounts = await countCharactersByGender(
    supabase,
    rows.map((g) => g.id)
  );
  let genders = rows.map((g) => ({
    id: g.id,
    slug: g.slug,
    characterCount: characterCounts[g.id] || 0,
    translations: (g.gender_translations || []).map((t) => ({
      language_code: t.language_code,
      name: t.name,
    })),
  }));

  if (sort_by === "name") {
    sortByTranslatedName(genders, query);
    genders = genders.slice(offset, offset + limit);
  }

  return succeed({ genders, totalCount: totalCount || 0 });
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
