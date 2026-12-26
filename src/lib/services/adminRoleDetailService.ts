/** Admin read, update and delete of one character role (`/api/admin/roles/[slug]`). */

import "server-only";

import { logger } from "@/lib/logger";
import {
  ROLE_DETAIL_COLUMNS,
  type RoleClient,
  type RoleRow,
  type RoleWriteFailure,
  toAdminRole,
} from "@/lib/services/adminRoleService";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { RoleTranslationData } from "@/lib/validations/admin-role-form";
import type { AdminRole } from "@/types/admin-roles";

async function countRoleCharacters(supabase: RoleClient, roleId: string) {
  return untypedTable(supabase, "character_character_roles")
    .select("character_id", { count: "exact", head: true })
    .eq("role_id", roleId);
}

async function fetchRoleRow(supabase: RoleClient, slug: string) {
  const { data, error } = await untypedTable(supabase, "character_roles")
    .select(ROLE_DETAIL_COLUMNS)
    .eq("slug", slug)
    .single();
  return error || !data ? null : (data as RoleRow);
}

async function findRoleId(supabase: RoleClient, slug: string, columns: string) {
  const { data, error } = await untypedTable(supabase, "character_roles")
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

  const translationRows = translations.map((t) => ({
    role_id: roleId,
    language_code: t.language_code,
    name: t.name,
    description: t.description || null,
  }));
  const { error: upsertError } = await untypedTable(supabase, "character_role_translations")
    .upsert(translationRows, { onConflict: "role_id,language_code" });
  if (upsertError) {
    logger.error("Error upserting role translations", { error: upsertError });
    return { status: "failed", message: "Failed to update role translations" };
  }

  const updated = await fetchRoleRow(supabase, slug);
  if (!updated) return { status: "failed", message: "Failed to fetch updated role" };
  const { count: characterCount } = await countRoleCharacters(supabase, roleId);
  return { status: "updated", role: toAdminRole(updated, characterCount || 0) };
}

async function deleteRoleRows(supabase: RoleClient, roleId: string, characterCount: number) {
  if (characterCount > 0) {
    const { error } = await untypedTable(supabase, "character_character_roles")
      .delete()
      .eq("role_id", roleId);
    if (error) {
      logger.error("Error cleaning up character_character_roles", { error });
      return "Failed to remove role references from characters";
    }
  }
  const { error: translationError } = await untypedTable(supabase, "character_role_translations")
    .delete()
    .eq("role_id", roleId);
  if (translationError) {
    logger.error("Error deleting role translations", { error: translationError });
    return "Failed to delete role translations";
  }
  const { error: deleteError } = await untypedTable(supabase, "character_roles")
    .delete()
    .eq("id", roleId);
  if (deleteError) {
    logger.error("Error deleting role", { error: deleteError });
    return "Failed to delete role";
  }
  return null;
}

export type RoleDeleteResult =
  | { status: "deleted" }
  | { status: "in_use"; usageCount: number }
  | Exclude<RoleWriteFailure, { status: "conflict" }>;

/** Deletes a role and its translations; `force` first removes its character links. */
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

  const failure = await deleteRoleRows(supabase, roleId, characterCount);
  return failure ? { status: "failed", message: failure } : { status: "deleted" };
}
