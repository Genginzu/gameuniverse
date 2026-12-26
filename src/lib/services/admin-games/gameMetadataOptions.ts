/**
 * Reference rows offered by the admin game form (`/api/admin/game-metadata`):
 * small tables are listed whole, large ones are searched by name.
 */
import "server-only";
import { untypedTable } from "@/lib/utils/untypedTable";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

export const SEARCHABLE_METADATA_TABLES = [
  "franchises",
  "series",
  "game_engines",
  "keywords",
] as const;
const LISTED_TABLES = ["themes", "game_modes", "player_perspectives"] as const;
const SEARCH_LIMIT = 20;

export type SearchableMetadataTable = (typeof SEARCHABLE_METADATA_TABLES)[number];

interface ReferenceRow {
  id: string;
  igdb_id: number | null;
  name: string | null;
}

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (char) => `\\${char}`);

export async function searchMetadataOptions(
  supabase: AdminGamesClient,
  table: SearchableMetadataTable,
  term: string
): Promise<ReferenceRow[] | null> {
  const { data, error } = await untypedTable(supabase, table)
    .select("id, igdb_id, name")
    .ilike("name", `%${escapeLike(term)}%`)
    .order("name")
    .limit(SEARCH_LIMIT);
  if (error) return null;
  return (data ?? []) as ReferenceRow[];
}

export async function listMetadataOptions(
  supabase: AdminGamesClient
): Promise<Record<string, unknown[]> | null> {
  const results = await Promise.all(
    LISTED_TABLES.map((table) =>
      untypedTable(supabase, table).select("id, igdb_id, name").order("name")
    )
  );
  if (results.some((result) => result.error)) return null;
  return Object.fromEntries(
    LISTED_TABLES.map((table, index) => [table, (results[index].data ?? []) as unknown[]])
  );
}
