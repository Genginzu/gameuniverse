/** Character roles with their character counts, for the character listing filter panel. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";

export interface CharacterRoleFilter {
  id: string;
  slug: string;
  name: string;
  characterCount: number;
}

interface RoleRow {
  id: string;
  slug: string;
  character_role_translations: { language_code: string; name: string }[];
}

async function countCharactersByRole(
  supabase: SupabaseClient<Database>,
  roleIds: string[]
): Promise<Record<string, number>> {
  if (roleIds.length === 0) return {};
  const { data } = await supabase
    .from("character_character_roles")
    .select("role_id")
    .in("role_id", roleIds);

  return ((data || []) as { role_id: string }[]).reduce(
    (acc, row) => {
      acc[row.role_id] = (acc[row.role_id] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
}

/** Roles named in `locale` (first translation otherwise); null on a database error. */
export async function listCharacterRoleFilters(
  supabase: SupabaseClient<Database>,
  locale: string
): Promise<CharacterRoleFilter[] | null> {
  const { data: roles, error } = await supabase
    .from("character_roles")
    .select("id, slug, character_role_translations(language_code, name)")
    .order("slug", { ascending: true });

  if (error) {
    logger.error("Error fetching roles", { error });
    return null;
  }

  const typedRoles = (roles || []) as RoleRow[];
  const charCounts = await countCharactersByRole(
    supabase,
    typedRoles.map((r) => r.id)
  );

  return typedRoles.map((role) => {
    const translation =
      role.character_role_translations.find((t) => t.language_code === locale) ??
      role.character_role_translations[0];
    return {
      id: role.id,
      slug: role.slug,
      name: translation?.name ?? role.slug,
      characterCount: charCounts[role.id] || 0,
    };
  });
}
