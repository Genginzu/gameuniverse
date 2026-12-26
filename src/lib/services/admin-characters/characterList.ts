/** Paginated admin list of characters (`GET /api/admin/characters`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import type { AdminCharacterQuery } from "@/lib/validations/admin-character-form";

interface CharacterRow {
  id: string;
  slug: string;
  main_image: string | null;
  created_at: string;
  updated_at: string;
  character_translations?: Array<{ name: string; role: string | null; language_code: string }>;
  character_games?: Array<{
    is_primary: boolean;
    games?: { id: string; game_translations?: Array<{ title: string; language_code: string }> };
  }>;
}

function toListItem(char: CharacterRow, locale: string) {
  const translations = char.character_translations ?? [];
  const translation =
    translations.find((t) => t.language_code === locale) || translations[0] || null;

  const primaryGameEntry = char.character_games?.find((cg) => cg.is_primary);
  const primaryGameTranslations = primaryGameEntry?.games?.game_translations ?? [];
  const primaryGameTitle =
    primaryGameTranslations.find((gt) => gt.language_code === locale)?.title ??
    primaryGameTranslations[0]?.title ??
    "";

  return {
    id: char.id,
    slug: char.slug,
    name: translation?.name || "Unnamed",
    role: translation?.role || null,
    mainImage: char.main_image,
    primaryGame: primaryGameTitle,
    updatedAt: char.updated_at,
  };
}

export type AdminCharacterListItem = ReturnType<typeof toListItem>;

export type CharacterListResult =
  | { ok: true; characters: AdminCharacterListItem[]; totalCount: number }
  | { ok: false; message: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function countCharacters(db: any, search: string) {
  if (!search) return db.from("characters").select("id", { count: "exact", head: true });
  return db
    .from("characters")
    .select("id, character_translations!inner(name)", { count: "exact", head: true })
    .ilike("character_translations.name", `%${search}%`);
}

export async function listAdminCharacters(
  supabase: SupabaseClient,
  params: AdminCharacterQuery
): Promise<CharacterListResult> {
  const { page, limit, sort_by, sort_order, locale } = params;
  const search = params.search?.trim() ?? "";
  const offset = (page - 1) * limit;
  // Character tables are not yet in generated Supabase types (database.types.ts)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  // Inner join on translations only when searching. Restricting character_games to the
  // primary link avoids fetching every game x language row; `!left` keeps unlinked characters.
  const translationJoin = search ? "character_translations!inner" : "character_translations";
  let query = db
    .from("characters")
    .select(
      `
        id,
        slug,
        main_image,
        created_at,
        updated_at,
        ${translationJoin}(
          name,
          role,
          language_code
        ),
        character_games!left(
          is_primary,
          games(
            id,
            game_translations(title, language_code)
          )
        )
      `
    )
    .eq("character_games.is_primary", true);
  if (search) query = query.ilike("character_translations.name", `%${search}%`);

  const { count: totalCount, error: countError } = await countCharacters(db, search);
  if (countError) {
    logger.error("Error counting characters", { error: countError });
    return { ok: false, message: "Failed to count characters" };
  }

  const sortColumn = sort_by === "name" ? "character_translations.name" : sort_by;
  const { data: characters, error } = await query
    .order(sortColumn, { ascending: sort_order === "asc" })
    .range(offset, offset + limit - 1);
  if (error) {
    logger.error("Error fetching admin characters", { error });
    return { ok: false, message: "Failed to fetch characters" };
  }

  return {
    ok: true,
    characters: ((characters as CharacterRow[] | null) ?? []).map((char) =>
      toListItem(char, locale)
    ),
    totalCount: totalCount || 0,
  };
}
