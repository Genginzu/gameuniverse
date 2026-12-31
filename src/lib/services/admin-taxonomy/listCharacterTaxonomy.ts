/**
 * Shared admin listing of a character taxonomy (genders, species): search on
 * the slug and on every translated name, character counts and name sort.
 * Counts come from an embedded `characters(count)` so they are not capped by
 * the PostgREST row limit. LIKE wildcards in the search match literally. A
 * name sort cannot run on the nested translations, so it loads every row page
 * by page and sorts in memory.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logger } from "@/lib/logger";
import { escapeLikeWildcards, ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import { taxonomyDisplayName } from "@/lib/utils/taxonomyDisplayName";

// The taxonomy tables are missing from the generated Supabase types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TaxonomyClient = SupabaseClient<any>;

export interface TaxonomyTableConfig {
  table: string;
  translationsTable: string;
  foreignKey: string;
}

export interface TaxonomyListQuery {
  page: number;
  limit: number;
  search?: string;
  sort_by: "slug" | "name";
  sort_order: "asc" | "desc";
  locale: string;
}

export interface TaxonomyListItem {
  id: string;
  slug: string;
  characterCount: number;
  translations: { language_code: string; name: string }[];
}

interface TaxonomyRow {
  id: string;
  slug: string;
  translations: { language_code: string; name: string }[] | null;
  characters: { count: number }[] | null;
}

interface FilterableQuery<T> {
  or(filters: string): T;
  ilike(column: string, pattern: string): T;
}

const ROW_PAGE_SIZE = 1000;

function listColumns(config: TaxonomyTableConfig) {
  return `id, slug, translations:${config.translationsTable}(language_code, name), characters(count)`;
}

async function findIdsByName(
  supabase: TaxonomyClient,
  config: TaxonomyTableConfig,
  search: string
): Promise<string[]> {
  const { data } = await supabase
    .from(config.translationsTable)
    .select(config.foreignKey)
    .ilike("name", `%${search}%`);
  const ids = ((data || []) as unknown as Record<string, string | null>[]).map(
    (row) => row[config.foreignKey]
  );
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}

function toItem(row: TaxonomyRow): TaxonomyListItem {
  return {
    id: row.id,
    slug: row.slug,
    characterCount: row.characters?.[0]?.count ?? 0,
    translations: (row.translations || []).map((t) => ({
      language_code: t.language_code,
      name: t.name,
    })),
  };
}

/** Loads every matching row in pages of 1000, the PostgREST response cap. */
async function fetchAllRows<T>(
  buildQuery: () => { range(from: number, to: number): PromiseLike<{ data: unknown; error: unknown }> }
): Promise<{ rows: T[]; error: unknown }> {
  const rows: T[] = [];
  for (let from = 0; ; from += ROW_PAGE_SIZE) {
    const { data, error } = await buildQuery().range(from, from + ROW_PAGE_SIZE - 1);
    if (error) return { rows, error };
    const page = (data || []) as T[];
    rows.push(...page);
    if (page.length < ROW_PAGE_SIZE) return { rows, error: null };
  }
}

export async function listCharacterTaxonomy(
  supabase: TaxonomyClient,
  config: TaxonomyTableConfig,
  query: TaxonomyListQuery
): Promise<{ ok: true; items: TaxonomyListItem[]; totalCount: number } | { ok: false; message: string }> {
  const { page, limit, sort_by, sort_order, locale } = query;
  const search = escapeLikeWildcards(query.search?.trim() ?? "");
  const offset = (page - 1) * limit;
  const nameMatchIds = search ? await findIdsByName(supabase, config, search) : [];

  const applySearch = <T extends FilterableQuery<T>>(dbQuery: T): T => {
    if (!search) return dbQuery;
    if (nameMatchIds.length === 0) return dbQuery.ilike("slug", `%${search}%`);
    return dbQuery.or(`${ilikeAnyFilter(["slug"], search)},id.in.(${nameMatchIds.join(",")})`);
  };

  const { count, error: countError } = await applySearch(
    supabase.from(config.table).select("id", { count: "exact", head: true })
  );
  if (countError) {
    logger.error(`Error counting ${config.table}`, { error: countError });
    return { ok: false, message: `Failed to count ${config.table}` };
  }

  const selectRows = () => applySearch(supabase.from(config.table).select(listColumns(config)));

  if (sort_by === "slug") {
    const { data, error } = await selectRows()
      .order("slug", { ascending: sort_order === "asc" })
      .range(offset, offset + limit - 1);
    if (error) {
      logger.error(`Error fetching ${config.table}`, { error });
      return { ok: false, message: `Failed to fetch ${config.table}` };
    }
    const items = ((data || []) as unknown as TaxonomyRow[]).map(toItem);
    return { ok: true, items, totalCount: count || 0 };
  }

  const { rows, error } = await fetchAllRows<TaxonomyRow>(() => selectRows().order("id"));
  if (error) {
    logger.error(`Error fetching ${config.table}`, { error });
    return { ok: false, message: `Failed to fetch ${config.table}` };
  }
  const direction = sort_order === "asc" ? 1 : -1;
  const items = rows
    .map(toItem)
    .sort(
      (a, b) =>
        direction *
        taxonomyDisplayName(a, locale).localeCompare(taxonomyDisplayName(b, locale), locale)
    )
    .slice(offset, offset + limit);
  return { ok: true, items, totalCount: count || 0 };
}
