/** Author profiles (username, avatar) of reviews and comments, keyed by user id. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";

export interface AuthorProfileRow {
  id: string;
  username: string | null;
  avatar_url: string | null;
}

/** A failed lookup yields an empty map: authors then render as anonymous. */
export async function fetchAuthorProfilesMap(
  supabase: SupabaseClient<Database>,
  userIds: string[]
): Promise<Map<string, AuthorProfileRow>> {
  const map = new Map<string, AuthorProfileRow>();
  if (userIds.length === 0) return map;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .in("id", userIds);

  if (error || !data) return map;

  for (const row of data as AuthorProfileRow[]) {
    map.set(row.id, row);
  }
  return map;
}

/** Distinct non-null author ids (anonymised rows have a NULL user_id). */
export function distinctAuthorIds(rows: { user_id: string | null }[]): string[] {
  return [...new Set(rows.map((row) => row.user_id).filter((id): id is string => id !== null))];
}
