/** Resolves a public character slug to its id. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { untypedTable } from "@/lib/utils/untypedTable";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

/** The character id, or null when the slug matches no character. */
export async function resolveCharacterId(supabase: Client, slug: string): Promise<string | null> {
  const { data, error } = await untypedTable(supabase, "characters")
    .select("id")
    .eq("slug", slug)
    .single();
  if (error || !data) return null;
  return (data as { id: string }).id;
}
