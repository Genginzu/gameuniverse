/** Paginated admin list of characters (`GET /api/admin/characters`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import type { AdminCharacterQuery } from "@/lib/validations/admin-character-form";
import {
  findCharacterIdsByTranslation,
  pickListTranslation,
  type ListTranslation,
} from "@/lib/services/admin-characters/characterListSort";

interface CharacterRow {
  id: string;
  slug: string;
  main_image: string | null;
  created_at: string;
  updated_at: string;
  character_translations?: ListTranslation[];
  character_games?: Array<{
    is_primary: boolean;
    games?: { id: string; game_translations?: Array<{ title: string; language_code: string }> };
  }>;
}

function toListItem(char: CharacterRow, locale: string) {
  const translation = pickListTranslation(char.character_translations ?? [], locale);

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

function countCharacters(db: SupabaseClient, search: string) {
  if (!search) return db.from("characters").select("id", { count: "exact", head: true });
  return db
    .from("characters")
    .select("id, character_translations!inner(name)", { count: "exact", head: true })
    .ilike("character_translations.name", `%${search}%`);
}

// Inner join on translations only when searching. Restricting character_games to the
// primary link avoids fetching every game x language row; `!left` keeps unlinked characters.
function selectCharacters(db: SupabaseClient, search: string) {
  const translationJoin = search ? "character_translations!inner" : "character_translations";
  const query = db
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
  return search ? query.ilike("character_translations.name", `%${search}%`) : query;
}

type PageResult = { rows: CharacterRow[]; totalCount: number } | { failure: string };

/** Name and role live in translations: ids are ordered first, then the page is fetched. */
async function fetchPageByTranslation(
  db: SupabaseClient,
  params: AdminCharacterQuery,
  search: string,
  offset: number
): Promise<PageResult> {
  let page: { ids: string[]; totalCount: number };
  try {
    page = await findCharacterIdsByTranslation(db, {
      search,
      field: params.sort_by === "role" ? "role" : "name",
      ascending: params.sort_order === "asc",
      locale: params.locale,
      offset,
      limit: params.limit,
    });
  } catch (error) {
    logger.error("Error sorting admin characters", { error });
    return { failure: "Failed to fetch characters" };
  }
  if (page.ids.length === 0) return { rows: [], totalCount: page.totalCount };

  const { data, error } = await selectCharacters(db, search).in("id", page.ids);
  if (error) {
    logger.error("Error fetching admin characters", { error });
    return { failure: "Failed to fetch characters" };
  }
  const byId = new Map(((data as unknown as CharacterRow[] | null) ?? []).map((r) => [r.id, r]));
  const rows = page.ids.map((id) => byId.get(id)).filter((row): row is CharacterRow => !!row);
  return { rows, totalCount: page.totalCount };
}

async function fetchPageByColumn(
  db: SupabaseClient,
  params: AdminCharacterQuery,
  search: string,
  offset: number
): Promise<PageResult> {
  const listQuery = selectCharacters(db, search);
  const { count, error: countError } = await countCharacters(db, search);
  if (countError) {
    logger.error("Error counting characters", { error: countError });
    return { failure: "Failed to count characters" };
  }

  const { data, error } = await listQuery
    .order(params.sort_by, { ascending: params.sort_order === "asc" })
    .range(offset, offset + params.limit - 1);
  if (error) {
    logger.error("Error fetching admin characters", { error });
    return { failure: "Failed to fetch characters" };
  }
  return { rows: (data as unknown as CharacterRow[] | null) ?? [], totalCount: count || 0 };
}

export async function listAdminCharacters(
  supabase: SupabaseClient,
  params: AdminCharacterQuery
): Promise<CharacterListResult> {
  const search = params.search?.trim() ?? "";
  const offset = (params.page - 1) * params.limit;
  const sortsOnTranslation = params.sort_by === "name" || params.sort_by === "role";

  const result = sortsOnTranslation
    ? await fetchPageByTranslation(supabase, params, search, offset)
    : await fetchPageByColumn(supabase, params, search, offset);
  if ("failure" in result) return { ok: false, message: result.failure };

  return {
    ok: true,
    characters: result.rows.map((char) => toListItem(char, params.locale)),
    totalCount: result.totalCount,
  };
}
