/** Admin read, update and delete of one character role (`/api/admin/roles/[slug]`). */

import "server-only";

import { logger } from "@/lib/logger";
import {
  ROLE_DETAIL_COLUMNS,
  type RoleClient,
  type RoleRow,
  type RoleWriteFailure,
  toAdminRole,
  toTranslationRows,
} from "@/lib/services/adminRoleService";
import type { RoleTranslationData } from "@/lib/validations/admin-role-form";
import type { AdminRole } from "@/types/admin-roles";

async function countRoleCharacters(supabase: RoleClient, roleId: string) {
  return supabase
    .from("character_character_roles")
    .select("character_id", { count: "exact", head: true })
    .eq("role_id", roleId);
}

async function fetchRoleRow(supabase: RoleClient, slug: string) {
  const { data, error } = await supabase
    .from("character_roles")
    .select(ROLE_DETAIL_COLUMNS)
    .eq("slug", slug)
    .single();
  return error || !data ? null : (data as RoleRow);
}

async function findRoleId(supabase: RoleClient, slug: string, columns: string) {
  const { data, error } = await supabase
    .from("character_roles")
    .select(columns)
    .eq("slug", slug)
    .single();
  return error || !data ? null : (data as unknown as { id: string }).id;
}

export async function getAdminRole(supabase: RoleClient, slug: string): Promise<AdminRole | null> {
  const role = await fetchRoleRow(supabase, slug);
  if (!role) return null;
  const { count: characterCount } = await countRoleCharacters(supabase, role.id);
  return toAdminRole(role, characterCount || 0);
}

export async function updateAdminRoleTranslations(
  supabase: RoleClient,
  slug: string,
  translations: RoleTranslationData[]
): Promise<
  { status: "updated"; role: AdminRole } | Exclude<RoleWriteFailure, { status: "conflict" }>
> {
  const roleId = await findRoleId(supabase, slug, "id");
  if (!roleId) return { status: "not_found" };

  const translationRows = toTranslationRows(roleId, translations);
  const { error: upsertError } = await supabase
    .from("character_role_translations")
    .upsert(translationRows, { onConflict: "role_id,language_code" });
  if (upsertError) {
    logger.error("Error upserting role translations", { error: upsertError });
    return { status: "failed", message: "Failed to update role translations" };
  }

  const namedLanguages = new Set(translationRows.map((row) => row.language_code));
  const clearedLanguages = translations
    .map((t) => t.language_code)
    .filter((code) => !namedLanguages.has(code));
  if (clearedLanguages.length > 0) {
    const { error: clearError } = await supabase
      .from("character_role_translations")
      .delete()
      .eq("role_id", roleId)
      .in("language_code", clearedLanguages);
    if (clearError) {
      logger.error("Error removing cleared role translations", { error: clearError });
      return { status: "failed", message: "Failed to update role translations" };
    }
  }

  const updated = await fetchRoleRow(supabase, slug);
  if (!updated) return { status: "failed", message: "Failed to fetch updated role" };
  const { count: characterCount } = await countRoleCharacters(supabase, roleId);
  return { status: "updated", role: toAdminRole(updated, characterCount || 0) };
}

export type RoleDeleteResult =
  | { status: "deleted" }
  | { status: "in_use"; usageCount: number }
  | Exclude<RoleWriteFailure, { status: "conflict" }>;

/** Deletes a role with its translations; `force` allows it while characters still use it. */
export async function deleteAdminRole(
  supabase: RoleClient,
  slug: string,
  force: boolean
): Promise<RoleDeleteResult> {
  const roleId = await findRoleId(supabase, slug, "id, slug");
  if (!roleId) return { status: "not_found" };

  const { count: usageCount, error: usageError } = await countRoleCharacters(supabase, roleId);
  if (usageError) {
    logger.error("Error checking role usage", { error: usageError });
    return { status: "failed", message: "Failed to check role usage" };
  }

  const characterCount = usageCount || 0;
  if (characterCount > 0 && !force) return { status: "in_use", usageCount: characterCount };

  // One statement: the foreign keys cascade to the translations and the character links.
  const { error: deleteError } = await supabase.from("character_roles").delete().eq("id", roleId);
  if (deleteError) {
    logger.error("Error deleting role", { error: deleteError });
    return { status: "failed", message: "Failed to delete role" };
  }
  return { status: "deleted" };
}
