/** Resolves a public game slug to its id (and IGDB id for the sync trigger). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

const NO_ROWS = "PGRST116";

export type GameLookup<T> =
  | { status: "found"; game: T }
  | { status: "not_found" }
  | { status: "error"; error: unknown };

async function lookup<T>(supabase: Client, slug: string, columns: string): Promise<GameLookup<T>> {
  const { data, error } = await supabase.from("games").select(columns).eq("slug", slug).single();
  if (data && !error) return { status: "found", game: data as T };
  if (!error || error.code === NO_ROWS) return { status: "not_found" };
  return { status: "error", error };
}

export function lookupGameId(supabase: Client, slug: string) {
  return lookup<{ id: string }>(supabase, slug, "id");
}

export function lookupGameSyncTarget(supabase: Client, slug: string) {
  return lookup<{ id: string; igdb_id: number | null }>(supabase, slug, "id, igdb_id");
}

/** The game id, or null on a missing slug or a failed read. */
export async function resolveGameId(supabase: Client, slug: string): Promise<string | null> {
  const result = await lookupGameId(supabase, slug);
  return result.status === "found" ? result.game.id : null;
}
