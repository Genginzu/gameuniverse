/**
 * Admin genre listing and creation (`/api/admin/genres`). A name sort cannot
 * run on the nested translations, so it sorts and paginates in memory.
 */
import "server-only";
import { logger } from "@/lib/logger";
import { ilikeAnyFilter, type SearchableQuery } from "@/lib/utils/postgrestFilter";
import {
  conflictFailure,
  errorFailure,
  succeed,
  type AdminGameResult,
  type AdminGamesClient,
} from "@/lib/services/admin-games/result";
import type { GenreFormData, GenreQueryParams } from "@/lib/validations/admin-genre-form";
import type { AdminGenre } from "@/types/admin-genres";

interface GenreRow {
  id: string;
  slug: string;
  genre_translations: {
    genre_id: string;
    language_code: string;
    name: string;
    description: string;
  }[];
}

async function findGenreIdsByName(supabase: AdminGamesClient, search: string, locale: string) {
  const { data } = await supabase
    .from("genre_translations")
    .select("genre_id")
    .eq("language_code", locale)
    .ilike("name", `%${search.trim()}%`);
  return (data || []).map((t) => t.genre_id).filter(Boolean) as string[];
}

async function countGamesByGenre(supabase: AdminGamesClient, genreIds: string[]) {
  if (genreIds.length === 0) return {} as Record<string, number>;
  const { data } = await supabase.from("game_genres").select("genre_id").in("genre_id", genreIds);
  return (data || []).reduce(
    (acc, row) => {
      acc[row.genre_id] = (acc[row.genre_id] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
}

function sortByTranslatedName(genres: AdminGenre[], query: GenreQueryParams) {
  genres.sort((a, b) => {
    const nameA = a.translations.find((t) => t.language_code === query.locale)?.name || a.slug;
    const nameB = b.translations.find((t) => t.language_code === query.locale)?.name || b.slug;
    const comparison = nameA.localeCompare(nameB);
    return query.sort_order === "asc" ? comparison : -comparison;
  });
}

export async function listAdminGenres(
  supabase: AdminGamesClient,
  query: GenreQueryParams
): Promise<AdminGameResult<{ genres: AdminGenre[]; totalCount: number }>> {
  const { page, limit, search, sort_by, sort_order, locale } = query;
  const offset = (page - 1) * limit;
  const searchIds = search?.trim() ? await findGenreIdsByName(supabase, search, locale) : null;

  const applySearchFilter = <Q extends SearchableQuery<Q>>(dbQuery: Q): Q => {
    if (!search?.trim()) return dbQuery;
    if (searchIds && searchIds.length > 0) {
      return dbQuery.or(`${ilikeAnyFilter(["slug"], search)},id.in.(${searchIds.join(",")})`);
    }
    return dbQuery.ilike("slug", `%${search.trim()}%`);
  };

  const { count: totalCount, error: countError } = await applySearchFilter(
    supabase.from("genres").select("id", { count: "exact", head: true })
  );
  if (countError) {
    logger.error("Error counting genres", { error: countError });
    return errorFailure("Failed to count genres");
  }

  let dataQuery = applySearchFilter(
    supabase
      .from("genres")
      .select("id, slug, genre_translations(genre_id, language_code, name, description)")
  );
  if (sort_by === "slug") {
    dataQuery = dataQuery
      .order("slug", { ascending: sort_order === "asc" })
      .range(offset, offset + limit - 1);
  }

  const { data, error: dataError } = await dataQuery;
  if (dataError) {
    logger.error("Error fetching genres", { error: dataError });
    return errorFailure("Failed to fetch genres");
  }

  const rows = (data || []) as GenreRow[];
  const gameCounts = await countGamesByGenre(
    supabase,
    rows.map((g) => g.id)
  );
  let genres = rows.map((g) => ({
    id: g.id,
    slug: g.slug,
    gameCount: gameCounts[g.id] || 0,
    translations: (g.genre_translations || []).map((t) => ({
      language_code: t.language_code,
      name: t.name,
      description: t.description || "",
    })),
  }));

  if (sort_by === "name") {
    sortByTranslatedName(genres, query);
    genres = genres.slice(offset, offset + limit);
  }

  return succeed({ genres, totalCount: totalCount || 0 });
}

export async function createAdminGenre(
  supabase: AdminGamesClient,
  form: GenreFormData
): Promise<AdminGameResult<AdminGenre>> {
  const { slug, translations } = form;
  const { data: genre, error: genreError } = await supabase
    .from("genres")
    .insert({ slug })
    .select("id, slug")
    .single();

  if (genreError) {
    if (genreError.code === "23505")
      return conflictFailure("A genre with this slug already exists");
    logger.error("Error creating genre", { error: genreError });
    return errorFailure("Failed to create genre");
  }

  const { error: translationError } = await supabase.from("genre_translations").insert(
    translations.map((t) => ({
      genre_id: genre.id,
      language_code: t.language_code,
      name: t.name,
      description: t.description || null,
    }))
  );

  if (translationError) {
    logger.error("Error creating genre translations", { error: translationError });
    await supabase.from("genres").delete().eq("id", genre.id);
    return errorFailure("Failed to create genre translations");
  }

  return succeed({
    id: genre.id,
    slug: genre.slug,
    gameCount: 0,
    translations: translations.map((t) => ({
      language_code: t.language_code,
      name: t.name,
      description: t.description || "",
    })),
  });
}
