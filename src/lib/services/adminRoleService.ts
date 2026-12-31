/**
 * Admin listing and creation of character roles (`/api/admin/roles`).
 * The character_roles tables are missing from the generated Supabase types.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { ilikeAnyFilter } from "@/lib/utils/postgrestFilter";
import type {
  RoleFormData,
  RoleQueryParams,
  RoleTranslationData,
} from "@/lib/validations/admin-role-form";
import type { AdminRole } from "@/types/admin-roles";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type RoleClient = SupabaseClient<any>;

export const ROLE_DETAIL_COLUMNS =
  "id, slug, character_role_translations(role_id, language_code, name, description)";

/** PostgREST counts the links server-side: fetching them would stop at 1000 rows. */
const ROLE_LIST_COLUMNS = `${ROLE_DETAIL_COLUMNS}, character_character_roles(count)`;

export interface RoleRow {
  id: string;
  slug: string;
  character_role_translations: {
    role_id: string;
    language_code: string;
    name: string;
    description: string | null;
  }[];
}

type RoleListRow = RoleRow & { character_character_roles?: { count: number }[] };

export type RoleWriteFailure =
  { status: "not_found" } | { status: "conflict" } | { status: "failed"; message: string };

interface SearchableQuery<T> {
  or(filters: string): T;
  ilike(column: string, pattern: string): T;
}

/** Database rows for the named translations; a language left without a name is skipped. */
export function toTranslationRows(roleId: string, translations: RoleTranslationData[]) {
  return translations
    .filter((t) => t.name.trim())
    .map((t) => ({
      role_id: roleId,
      language_code: t.language_code,
      name: t.name.trim(),
      description: t.description?.trim() || null,
    }));
}

export function toAdminRole(row: RoleRow, characterCount: number): AdminRole {
  return {
    id: row.id,
    slug: row.slug,
    characterCount,
    translations: (row.character_role_translations || []).map((t) => ({
      language_code: t.language_code,
      name: t.name,
      description: t.description || "",
    })),
  };
}

/** Matches every language: the list falls back to another language's name when one is missing. */
async function findRoleIdsByName(supabase: RoleClient, search: string) {
  const { data } = await supabase
    .from("character_role_translations")
    .select("role_id")
    .ilike("name", `%${search.trim()}%`);
  const ids = ((data || []) as { role_id: string }[]).map((t) => t.role_id).filter(Boolean);
  return [...new Set(ids)];
}

/** The name sort is applied after fetching, then paginated in memory. */
export async function listAdminRoles(
  supabase: RoleClient,
  query: RoleQueryParams
): Promise<{ ok: true; roles: AdminRole[]; totalCount: number } | { ok: false; message: string }> {
  const { page, limit, search, sort_by, sort_order, locale } = query;
  const offset = (page - 1) * limit;
  const searchRoleIds = search?.trim() ? await findRoleIdsByName(supabase, search) : null;

  const applySearchFilter = <T extends SearchableQuery<T>>(dbQuery: T): T => {
    if (!search?.trim()) return dbQuery;
    if (searchRoleIds && searchRoleIds.length > 0) {
      return dbQuery.or(`${ilikeAnyFilter(["slug"], search)},id.in.(${searchRoleIds.join(",")})`);
    }
    return dbQuery.ilike("slug", `%${search.trim()}%`);
  };

  const { count: totalCount, error: countError } = await applySearchFilter(
    supabase.from("character_roles").select("id", { count: "exact", head: true })
  );
  if (countError) {
    logger.error("Error counting roles", { error: countError });
    return { ok: false, message: "Failed to count roles" };
  }

  let dataQuery = applySearchFilter(supabase.from("character_roles").select(ROLE_LIST_COLUMNS));
  if (sort_by === "slug") {
    dataQuery = dataQuery
      .order("slug", { ascending: sort_order === "asc" })
      .range(offset, offset + limit - 1);
  }
  const { data: rolesRaw, error: dataError } = await dataQuery;
  if (dataError) {
    logger.error("Error fetching roles", { error: dataError });
    return { ok: false, message: "Failed to fetch roles" };
  }

  const rows = (rolesRaw || []) as RoleListRow[];
  let roles = rows.map(({ character_character_roles: links, ...row }) =>
    toAdminRole(row, links?.[0]?.count ?? 0)
  );
  if (sort_by === "name") {
    const displayName = (role: AdminRole) =>
      role.translations.find((t) => t.language_code === locale)?.name ??
      role.translations[0]?.name ??
      role.slug;
    roles.sort((a, b) => {
      const order = displayName(a).localeCompare(displayName(b));
      return sort_order === "asc" ? order : -order;
    });
    roles = roles.slice(offset, offset + limit);
  }
  return { ok: true, roles, totalCount: totalCount || 0 };
}

/** Creates the role then its translations; removes the role if translations fail. */
export async function createAdminRole(
  supabase: RoleClient,
  form: RoleFormData
): Promise<
  { status: "created"; role: AdminRole } | Exclude<RoleWriteFailure, { status: "not_found" }>
> {
  const { data: roleData, error: roleError } = await supabase
    .from("character_roles")
    .insert({ slug: form.slug })
    .select("id, slug")
    .single();
  const role = roleData as { id: string; slug: string } | null;
  if (roleError || !role) {
    if (roleError?.code === "23505") return { status: "conflict" };
    if (roleError) logger.error("Error creating role", { error: roleError });
    return { status: "failed", message: "Failed to create role" };
  }

  const translationRows = toTranslationRows(role.id, form.translations);
  const { error: translationError } = await supabase
    .from("character_role_translations")
    .insert(translationRows);
  if (translationError) {
    logger.error("Error creating role translations", { error: translationError });
    await supabase.from("character_roles").delete().eq("id", role.id);
    return { status: "failed", message: "Failed to create role translations" };
  }

  return {
    status: "created",
    role: toAdminRole({ ...role, character_role_translations: translationRows }, 0),
  };
}
