/** Lightweight profile lookups used by player routes (existence check, mention search). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";

type Client = SupabaseClient<Database>;

const MAX_SEARCH_RESULTS = 6;

export interface PlayerSearchResult {
  id: string;
  username: string | null;
  avatarUrl: string | null;
}

export async function profileExists(supabase: Client, playerId: string): Promise<boolean> {
  const { data } = await supabase.from("profiles").select("id").eq("id", playerId).maybeSingle();
  return Boolean(data);
}

/** Never throws on a query error: the mention autocomplete then shows no result. */
export async function searchPlayersByUsername(
  supabase: Client,
  query: string
): Promise<PlayerSearchResult[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .ilike("username", `%${query}%`)
    .limit(MAX_SEARCH_RESULTS);

  if (error) {
    logger.error("Player search failed", { error: error.message });
    return [];
  }

  return (data ?? []).map((profile) => ({
    id: profile.id,
    username: profile.username,
    avatarUrl: profile.avatar_url,
  }));
}
