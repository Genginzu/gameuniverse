/** Admin listing and creation of platforms (`/api/admin/platforms`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { fetchGameFilterCounts } from "@/lib/services/gameFilterCounts";
import { getPlatformDisplayName } from "@/lib/utils/platformDisplayName";
import { ilikeAnyFilter, type SearchableQuery } from "@/lib/utils/postgrestFilter";
import {
  hasTranslationName,
  type PlatformFormData,
  type PlatformQueryParams,
  type PlatformTranslationData,
} from "@/lib/validations/admin-platform-form";
import type { AdminPlatform } from "@/types/admin-platforms";

type Client = SupabaseClient<Database>;

export const PLATFORM_DETAIL_COLUMNS =
  "id, slug, icon_url, platform_translations(platform_id, language_code, name, abbreviation)";

export interface PlatformRow {
  id: string;
  slug: string;
  icon_url: string | null;
  platform_translations: {
    platform_id: string;
    language_code: string;
    name: string;
    abbreviation: string | null;
  }[];
}

export type PlatformFailure = { ok: false; message: string };

export function toAdminPlatform(row: PlatformRow, gameCount: number): AdminPlatform {
  return {
    id: row.id,
    slug: row.slug,
    iconUrl: row.icon_url || undefined,
    gameCount,
    translations: (row.platform_translations || []).map((t) => ({
      language_code: t.language_code,
      name: t.name,
      abbreviation: t.abbreviation || undefined,
    })),
  };
}

/** Rows to write for the translations that carry a name; unnamed ones are dropped. */
export function toTranslationRows(platformId: string, translations: PlatformTranslationData[]) {
  return translations.filter(hasTranslationName).map((t) => ({
    platform_id: platformId,
    language_code: t.language_code,
    name: t.name.trim(),
    abbreviation: t.abbreviation?.trim() || null,
  }));
}

/** Matches names and abbreviations in every language, so an English-only name is found from FR. */
async function findPlatformIdsByName(supabase: Client, search: string) {
  const { data: matchingTranslations } = await supabase
    .from("platform_translations")
    .select("platform_id")
    .or(ilikeAnyFilter(["name", "abbreviation"], search));
  const ids = (matchingTranslations || []).map((t) => t.platform_id).filter(Boolean);
  return [...new Set(ids)] as string[];
}

function sortPlatforms(platforms: AdminPlatform[], query: PlatformQueryParams) {
  const { sort_by, sort_order, locale } = query;
  const direction = sort_order === "asc" ? 1 : -1;
  platforms.sort((a, b) => {
    if (sort_by === "game_count") return (a.gameCount - b.gameCount) * direction;
    const nameA = getPlatformDisplayName(a, locale);
    const nameB = getPlatformDisplayName(b, locale);
    return nameA.localeCompare(nameB, locale, { sensitivity: "base" }) * direction;
  });
}

/** Name and game-count sorts are applied after fetching, then paginated in memory. */
export async function listAdminPlatforms(
  supabase: Client,
  query: PlatformQueryParams
): Promise<{ ok: true; platforms: AdminPlatform[]; totalCount: number } | PlatformFailure> {
  const { page, limit, search, sort_by, sort_order } = query;
  const offset = (page - 1) * limit;
  const searchPlatformIds = search?.trim() ? await findPlatformIdsByName(supabase, search) : null;

  const applySearchFilter = <Q extends SearchableQuery<Q>>(dbQuery: Q): Q => {
    if (!search?.trim()) return dbQuery;
    if (searchPlatformIds && searchPlatformIds.length > 0) {
      return dbQuery.or(
        `${ilikeAnyFilter(["slug"], search)},id.in.(${searchPlatformIds.join(",")})`
      );
    }
    return dbQuery.ilike("slug", `%${search.trim()}%`);
  };

  const { count: totalCount, error: countError } = await applySearchFilter(
    supabase.from("platforms").select("id", { count: "exact", head: true })
  );
  if (countError) {
    logger.error("Error counting platforms", { error: countError });
    return { ok: false, message: "Failed to count platforms" };
  }

  let dataQuery = applySearchFilter(supabase.from("platforms").select(PLATFORM_DETAIL_COLUMNS));
  if (sort_by === "slug") {
    dataQuery = dataQuery.order("slug", { ascending: sort_order === "asc" });
    dataQuery = dataQuery.range(offset, offset + limit - 1);
  }
  const { data: platformsRaw, error: dataError } = await dataQuery;
  if (dataError) {
    logger.error("Error fetching platforms", { error: dataError });
    return { ok: false, message: "Failed to fetch platforms" };
  }

  const rows = (platformsRaw || []) as PlatformRow[];
  const gameCounts = (await fetchGameFilterCounts(supabase)).platform;
  let platforms = rows.map((p) => toAdminPlatform(p, gameCounts.get(p.id) ?? 0));
  if (sort_by === "name" || sort_by === "game_count") {
    sortPlatforms(platforms, query);
    platforms = platforms.slice(offset, offset + limit);
  }
  return { ok: true, platforms, totalCount: totalCount || 0 };
}

export type PlatformWriteFailure =
  { status: "not_found" } | { status: "conflict" } | { status: "failed"; message: string };

export type PlatformCreateResult =
  | { status: "created"; platform: AdminPlatform }
  | Exclude<PlatformWriteFailure, { status: "not_found" }>;

/** Creates the platform then its translations; removes the platform if translations fail. */
export async function createAdminPlatform(
  supabase: Client,
  form: PlatformFormData
): Promise<PlatformCreateResult> {
  const { slug, iconUrl, translations } = form;
  const { data: platform, error: platformError } = await supabase
    .from("platforms")
    .insert({ slug, icon_url: iconUrl || null })
    .select("id, slug, icon_url")
    .single();
  if (platformError) {
    if (platformError.code === "23505") return { status: "conflict" };
    logger.error("Error creating platform", { error: platformError });
    return { status: "failed", message: "Failed to create platform" };
  }

  const translationRows = toTranslationRows(platform.id, translations);
  const { error: translationError } = await supabase
    .from("platform_translations")
    .insert(translationRows);
  if (translationError) {
    logger.error("Error creating platform translations", { error: translationError });
    await supabase.from("platforms").delete().eq("id", platform.id);
    return { status: "failed", message: "Failed to create platform translations" };
  }

  return {
    status: "created",
    platform: toAdminPlatform({ ...platform, platform_translations: translationRows }, 0),
  };
}
