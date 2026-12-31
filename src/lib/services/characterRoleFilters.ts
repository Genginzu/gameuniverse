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
  character_character_roles?: { count: number }[];
}

/** Roles named in `locale` (first translation otherwise); null on a database error. */
export async function listCharacterRoleFilters(
  supabase: SupabaseClient<Database>,
  locale: string
): Promise<CharacterRoleFilter[] | null> {
  // The link count is computed by PostgREST: fetching the links would stop at 1000 rows.
  const { data: roles, error } = await supabase
    .from("character_roles")
    .select(
      "id, slug, character_role_translations(language_code, name), character_character_roles(count)"
    )
    .order("slug", { ascending: true });

  if (error) {
    logger.error("Error fetching roles", { error });
    return null;
  }

  const typedRoles = (roles || []) as unknown as RoleRow[];

  return typedRoles.map((role) => {
    const translation =
      role.character_role_translations.find((t) => t.language_code === locale) ??
      role.character_role_translations[0];
    return {
      id: role.id,
      slug: role.slug,
      name: translation?.name ?? role.slug,
      characterCount: role.character_character_roles?.[0]?.count ?? 0,
    };
  });
}
