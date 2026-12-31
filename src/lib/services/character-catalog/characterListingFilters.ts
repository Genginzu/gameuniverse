/** Resolves the role / platform filters of the characters listing into character ids. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

const unique = (ids: string[]) => [...new Set<string>(ids)];

/** PostgREST returns at most 1000 rows per request: the links are read page by page. */
const LINK_PAGE_SIZE = 1000;

async function characterIdsLinkedToRoles(supabase: Client, roleIds: string[]) {
  const characterIds: string[] = [];
  for (let from = 0; ; from += LINK_PAGE_SIZE) {
    const { data: links, error } = await supabase
      .from("character_character_roles")
      .select("character_id")
      .in("role_id", roleIds)
      .order("character_id")
      .order("role_id")
      .range(from, from + LINK_PAGE_SIZE - 1);
    if (error || !links) break;
    characterIds.push(...links.map((r: { character_id: string }) => r.character_id));
    if (links.length < LINK_PAGE_SIZE) break;
  }
  return unique(characterIds);
}

/** Characters having one of the role slugs; null when no role filter is set. */
async function characterIdsForRoles(supabase: Client, roles: string[]) {
  if (roles.length === 0) return null;
  const { data: roleRows } = await supabase.from("character_roles").select("id").in("slug", roles);
  if (!roleRows || roleRows.length === 0) return [];

  return characterIdsLinkedToRoles(
    supabase,
    roleRows.map((r: { id: string }) => r.id)
  );
}

/** Characters appearing in a game of one of the platform slugs; null without platform filter. */
async function characterIdsForPlatforms(supabase: Client, platforms: string[]) {
  if (platforms.length === 0) return null;
  const { data: platformRows } = await supabase
    .from("platforms")
    .select("id")
    .in("slug", platforms);
  if (!platformRows || platformRows.length === 0) return [];

  const platformIds = platformRows.map((p: { id: string }) => p.id);
  const { data: gameRows } = await supabase
    .from("game_platforms")
    .select("game_id")
    .in("platform_id", platformIds);
  const gameIds = unique(gameRows?.map((r: { game_id: string }) => r.game_id) ?? []);
  if (gameIds.length === 0) return [];

  const { data: characterRows } = await supabase
    .from("character_games")
    .select("character_id")
    .in("game_id", gameIds);
  return unique((characterRows || []).map((r: { character_id: string }) => r.character_id));
}

/**
 * Character ids matching every set filter (intersection), or null when neither
 * the role nor the platform filter is set.
 */
export async function resolveCharacterIdFilter(
  supabase: Client,
  filters: { roles: string[]; platforms: string[] }
): Promise<string[] | null> {
  const roleIds = await characterIdsForRoles(supabase, filters.roles);
  const platformIds = await characterIdsForPlatforms(supabase, filters.platforms);

  if (roleIds !== null && platformIds !== null) {
    const platformSet = new Set(platformIds);
    return roleIds.filter((id) => platformSet.has(id));
  }
  return roleIds ?? platformIds;
}
