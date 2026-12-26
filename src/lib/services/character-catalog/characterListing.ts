/** Characters listing of `GET /api/characters` (search, role and platform filters, pagination). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { calculateOffset } from "@/lib/api-utils";
import { logger } from "@/lib/logger";
import { pickTranslationWithName } from "@/lib/utils/pickTranslation";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { CharacterRowWithRelations } from "@/types/supabase-queries";

import { resolveCharacterIdFilter } from "./characterListingFilters";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

const CHARACTER_LIST_SELECT = `
  id, slug, main_image, background_color, created_at,
  character_translations(language_code, name, role, description),
  character_games(is_primary, games(id, slug, game_translations(title)))
`;

export interface CharacterListingParams {
  search: string;
  roles: string[];
  platforms: string[];
  page: number;
  limit: number;
  locale: string;
}

export type CharacterListingResult =
  | { status: "ok"; body: Record<string, unknown> }
  | { status: "error"; message: string };

function paginated(characters: unknown[], page: number, limit: number, totalCount: number) {
  const totalPages = Math.ceil(totalCount / limit);
  return {
    characters,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  };
}

function emptyListing(page: number) {
  return {
    characters: [],
    pagination: {
      currentPage: page,
      totalPages: 0,
      totalCount: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    },
  };
}

function toListItem(character: CharacterRowWithRelations, locale: string) {
  const translation = pickTranslationWithName(character.character_translations, locale);
  if (!translation?.name?.trim()) return null;

  const primaryGameRelation = character.character_games?.find((cg) => cg.is_primary === true);
  const primaryGame =
    primaryGameRelation?.games?.game_translations?.[0]?.title ||
    character.character_games?.[0]?.games?.game_translations?.[0]?.title ||
    undefined;

  return {
    id: character.id,
    slug: character.slug,
    name: translation.name,
    role: translation?.role,
    description: translation?.description,
    mainImage: character.main_image,
    backgroundColor: character.background_color,
    primaryGame,
    gamesCount: character.character_games?.length || 0,
  };
}

/** Counts every character (locale fallback keeps characters without the requested translation). */
function buildCountQuery(supabase: Client, search: string, ids: string[] | null) {
  let countQuery = search
    ? untypedTable(supabase, "characters")
        .select("id, character_translations!inner(name)", { count: "exact", head: true })
        .ilike("character_translations.name", `%${search}%`)
    : untypedTable(supabase, "characters").select("id", { count: "exact", head: true });
  if (ids !== null && ids.length > 0) countQuery = countQuery.in("id", ids);
  return countQuery;
}

export async function listCharacters(
  supabase: Client,
  params: CharacterListingParams
): Promise<CharacterListingResult> {
  const { page, limit, locale } = params;
  const search = params.search.trim();
  const offset = calculateOffset(page, limit);

  let query = untypedTable(supabase, "characters")
    .select(CHARACTER_LIST_SELECT)
    .eq("character_games.games.game_translations.language_code", locale);
  if (search) query = query.ilike("character_translations.name", `%${search}%`);

  const filteredIds = await resolveCharacterIdFilter(supabase, params);
  if (filteredIds !== null) {
    if (filteredIds.length === 0) return { status: "ok", body: emptyListing(page) };
    query = query.in("id", filteredIds);
  }

  const { count: totalCount, error: countError } = await buildCountQuery(
    supabase,
    search,
    filteredIds
  );
  if (countError) {
    logger.error("Error counting characters", { error: countError });
    return { status: "error", message: "Failed to count characters" };
  }

  // Characters with an image first (by view_count desc), then the others.
  const { data: characters, error } = await query
    .order("main_image", { ascending: false, nullsFirst: false })
    .order("view_count", { ascending: false })
    .order("name", { referencedTable: "character_translations", ascending: true })
    .range(offset, offset + limit - 1);
  if (error) {
    logger.error("Error fetching characters", { error });
    return { status: "error", message: "Failed to fetch characters" };
  }

  const items = ((characters || []) as unknown as CharacterRowWithRelations[])
    .map((character) => toListItem(character, locale))
    .filter((c): c is NonNullable<typeof c> => c !== null);
  return { status: "ok", body: paginated(items, page, limit, totalCount || 0) };
}
