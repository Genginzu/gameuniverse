/** Reads and writes of IGDB-linked games missing a bulk-importable field. */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import {
  BULK_FIELD_TO_OVERRIDE,
  BULK_IMPORTABLE_COLUMNS,
  isBulkFieldAlias,
} from "@/lib/services/igdb-fields/registry";
import type { BulkFieldAlias } from "@/types/admin-games";

export type BulkImportClient = SupabaseClient<Database>;

export interface BulkImportGame {
  id: string;
  slug: string;
  igdbId: number | null;
  title: string;
  coverImage: string | null;
  viewCount: number;
  metascore: number | null;
}

/**
 * Missing-data counts per field, excluding games whose field an admin overrode.
 * One RPC scan (migration 20261227000004); needs the service-role client.
 */
export async function countMissingGameFields(
  supabase: BulkImportClient
): Promise<Record<string, number>> {
  const aliases = Object.keys(BULK_IMPORTABLE_COLUMNS).filter(isBulkFieldAlias);
  const { data, error } = await supabase.rpc("count_games_missing_fields", {
    p_fields: aliases.map((alias) => ({
      alias,
      column: BULK_IMPORTABLE_COLUMNS[alias],
      override: BULK_FIELD_TO_OVERRIDE[alias],
    })),
  });
  if (error) logger.warn("Bulk import counts failed", { error });

  const counts = (data ?? {}) as Record<string, number>;
  return Object.fromEntries(aliases.map((alias) => [alias, Number(counts[alias] ?? 0)]));
}

async function fetchEnglishTitles(supabase: BulkImportClient, gameIds: string[]) {
  if (gameIds.length === 0) return {};
  const { data: translations } = await supabase
    .from("game_translations")
    .select("game_id, title")
    .in("game_id", gameIds)
    .eq("language_code", "en");
  return translations
    ? (Object.fromEntries(translations.map((t) => [t.game_id, t.title])) as Record<string, string>)
    : {};
}

/** A page of games missing `field`, most viewed first; null when the query fails. Service role. */
export async function listGamesMissingField(
  supabase: BulkImportClient,
  field: BulkFieldAlias,
  limit: number,
  offset: number
): Promise<{ games: BulkImportGame[]; total: number } | null> {
  const { data, error } = await supabase.rpc("list_games_missing_field", {
    p_column: BULK_IMPORTABLE_COLUMNS[field],
    p_override: BULK_FIELD_TO_OVERRIDE[field],
    p_limit: limit,
    p_offset: offset,
  });
  if (error) {
    logger.error("Error fetching games for bulk import", { field, error });
    return null;
  }

  const rows = data ?? [];
  const titles = await fetchEnglishTitles(
    supabase,
    rows.map((g) => g.id)
  );
  return {
    games: rows.map((g) => ({
      id: g.id,
      slug: g.slug,
      igdbId: g.igdb_id,
      title: titles[g.id] || g.slug,
      coverImage: g.cover_image_url,
      viewCount: g.view_count ?? 0,
      metascore: g.metascore ?? null,
    })),
    total: Number(rows[0]?.total ?? 0),
  };
}

/**
 * One page of `{ id, igdbId }` for games missing `field`, in id order after
 * `afterId`. Keyset paging stays correct while synced games leave the set.
 * Throws on a query error so the caller does not mistake it for "finished".
 */
export async function fetchGamesMissingFieldPage(
  supabase: BulkImportClient,
  field: BulkFieldAlias,
  afterId: string | null,
  pageSize: number
): Promise<Array<{ id: string; igdbId: number }>> {
  const column = field === "metascore" ? "metascore" : BULK_IMPORTABLE_COLUMNS[field];
  let query = supabase
    .from("games")
    .select("id, igdb_id")
    .not("igdb_id", "is", null)
    .is(column, null);
  if (afterId) query = query.gt("id", afterId);

  const { data, error } = await query.order("id", { ascending: true }).limit(pageSize);
  if (error) throw new Error(`Failed to list games missing ${field}: ${error.message}`);

  return (data ?? [])
    .filter((g): g is { id: string; igdb_id: number } => g.igdb_id !== null)
    .map((g) => ({ id: g.id, igdbId: g.igdb_id }));
}

/** Writes a placeholder so a game IGDB has no value for stays out of the missing list. */
export async function applyGameFieldFallback(
  supabase: BulkImportClient,
  gameId: string,
  column: string,
  fallback: string | number | null
): Promise<void> {
  await supabase
    .from("games")
    // @ts-expect-error column is dynamic; the caller guarantees a valid games column
    .update({ [column]: fallback })
    .eq("id", gameId)
    .is(column, null);
}

export async function updateGameMetascore(
  supabase: BulkImportClient,
  gameId: string,
  score: number | null
): Promise<void> {
  await supabase.from("games").update({ metascore: score }).eq("id", gameId);
}
