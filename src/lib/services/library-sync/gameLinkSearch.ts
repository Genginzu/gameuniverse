/**
 * Admin "link to a game" search of the library-sync page: every site game and
 * every IGDB game whose title contains all query words, ranked by closeness to
 * the query so "Rust" puts "Rust" ahead of "Trust" or "Rusty Lake".
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { IGDBService } from "@/lib/services/igdbService";
import {
  compareRelevanceKeys,
  relevanceKey,
  type RelevanceKey,
} from "@/lib/utils/gameNameRelevance";
import type { IGDBSearchResult } from "@/types/igdb";
import type { GameLinkCandidate } from "@/types/library-sync";

/** PostgREST returns at most 1000 rows per request. */
const LOCAL_PAGE_SIZE = 1000;
/** Safety cap on the local scan. */
const MAX_LOCAL_ROWS = 20000;

interface TranslationRow {
  title: string;
  language_code: string | null;
  game_id: string;
  games: {
    id: string;
    slug: string;
    igdb_id: number | null;
    cover_image_url: string | null;
    release_date: string | null;
  } | null;
}

interface LocalGame {
  candidate: GameLinkCandidate;
  titles: string[];
}

function escapeLike(word: string): string {
  return word.replace(/[\\%_]/g, (c) => `\\${c}`);
}

async function fetchTranslationRows(admin: SupabaseClient, query: string) {
  const queryWords = query.split(/\s+/).filter(Boolean);
  const rows: TranslationRow[] = [];
  for (let from = 0; from < MAX_LOCAL_ROWS; from += LOCAL_PAGE_SIZE) {
    let request = admin
      .from("game_translations")
      .select(
        "title, language_code, game_id, games!inner(id, slug, igdb_id, cover_image_url, release_date)"
      );
    for (const word of queryWords) request = request.ilike("title", `%${escapeLike(word)}%`);
    const { data, error } = await request
      .order("id", { ascending: true })
      .range(from, from + LOCAL_PAGE_SIZE - 1);
    if (error) throw new Error(`Local game search failed: ${error.message}`);
    const page = (data ?? []) as unknown as TranslationRow[];
    rows.push(...page);
    if (page.length < LOCAL_PAGE_SIZE) break;
  }
  return rows;
}

/** Site games matching every query word, one entry per game (title in `locale` first). */
export async function searchLocalGames(
  admin: SupabaseClient,
  query: string,
  locale: string
): Promise<LocalGame[]> {
  const byId = new Map<string, LocalGame & { localeTitle: boolean }>();
  for (const row of await fetchTranslationRows(admin, query)) {
    const game = row.games;
    if (!game) continue;
    const isLocale = row.language_code === locale;
    const existing = byId.get(game.id);
    if (existing) {
      existing.titles.push(row.title);
      if (isLocale && !existing.localeTitle) {
        existing.candidate.name = row.title;
        existing.localeTitle = true;
      }
      continue;
    }
    byId.set(game.id, {
      localeTitle: isLocale,
      titles: [row.title],
      candidate: {
        source: "local",
        gameId: game.id,
        igdbId: game.igdb_id,
        name: row.title,
        slug: game.slug,
        coverUrl: game.cover_image_url,
        releaseYear: game.release_date ? new Date(game.release_date).getFullYear() : null,
        developer: null,
      },
    });
  }
  return [...byId.values()].map(({ candidate, titles }) => ({ candidate, titles }));
}

function igdbCandidate(game: IGDBSearchResult): GameLinkCandidate {
  return {
    source: "igdb",
    gameId: null,
    igdbId: game.id,
    name: game.name,
    slug: game.slug,
    coverUrl: game.cover_url ?? null,
    releaseYear: game.release_year ?? null,
    developer: game.developer ?? null,
  };
}

/**
 * Merges site and IGDB games (an IGDB game already on the site appears once,
 * as the site game) and sorts them by relevance, site games first on a tie.
 */
export function mergeGameLinkCandidates(
  query: string,
  localGames: LocalGame[],
  igdbGames: IGDBSearchResult[]
): GameLinkCandidate[] {
  const localIgdbIds = new Set(
    localGames.map((g) => g.candidate.igdbId).filter((id): id is number => id !== null)
  );
  const ranked: Array<{ candidate: GameLinkCandidate; key: RelevanceKey }> = [
    ...localGames.map((g) => ({ candidate: g.candidate, key: relevanceKey(g.titles, query) })),
    ...igdbGames
      .filter((g) => !localIgdbIds.has(g.id))
      .map((g) => ({ candidate: igdbCandidate(g), key: relevanceKey([g.name], query) })),
  ];
  ranked.sort(
    (a, b) =>
      a.key.tier - b.key.tier ||
      Number(a.candidate.source === "igdb") - Number(b.candidate.source === "igdb") ||
      compareRelevanceKeys(a.key, b.key)
  );
  return ranked.map((r) => r.candidate);
}

/**
 * Searches the site and IGDB in parallel. A failing source is logged and
 * skipped so the other one still answers; both failing throws.
 */
export async function searchGameLinkCandidates(
  admin: SupabaseClient,
  query: string,
  locale: string
): Promise<GameLinkCandidate[]> {
  const [local, igdb] = await Promise.allSettled([
    searchLocalGames(admin, query, locale),
    IGDBService.searchAllGames(query),
  ]);
  if (local.status === "rejected")
    logger.error("Game link local search failed", { error: local.reason });
  if (igdb.status === "rejected")
    logger.error("Game link IGDB search failed", { error: igdb.reason });
  if (local.status === "rejected" && igdb.status === "rejected") {
    throw new Error("Game link search failed on both sources");
  }
  return mergeGameLinkCandidates(
    query,
    local.status === "fulfilled" ? local.value : [],
    igdb.status === "fulfilled" ? igdb.value : []
  );
}
