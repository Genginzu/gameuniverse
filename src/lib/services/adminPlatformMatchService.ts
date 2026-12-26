/**
 * Admin review of the shared platform → game match cache (`platform_game_matches`):
 * listing unmatched titles and linking them to a local or IGDB game.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { GameImportService } from "@/lib/services/gameImportService";
import { backfillMatch } from "@/lib/services/librarySyncBackfill";

type Client = SupabaseClient<Database>;
/** The service-role client from `getSupabaseAdmin()` is untyped. */
type AdminClient = SupabaseClient;

export const PLATFORM_MATCH_PAGE_SIZE = 25;

interface MatchRow {
  platform: string;
  source_id: string;
  game_id: string | null;
  name: string | null;
  updated_at: string;
}

interface GameTitleRow {
  id: string;
  slug: string;
  game_translations: Array<{ title: string; language_code: string }> | null;
}

export interface PlatformMatchFilters {
  platform: string | null;
  status: string;
  search: string | null;
  locale: string;
  page: number;
}

async function resolveGameTitles(supabase: Client, rows: MatchRow[], locale: string) {
  const gameIds = rows.map((r) => r.game_id).filter((id): id is string => !!id);
  const titleById = new Map<string, { title: string; slug: string }>();
  if (gameIds.length === 0) return titleById;

  const { data: games } = await supabase
    .from("games")
    .select("id, slug, game_translations(title, language_code)")
    .in("id", Array.from(new Set(gameIds)));
  for (const g of (games ?? []) as GameTitleRow[]) {
    const tr =
      g.game_translations?.find((t) => t.language_code === locale) ?? g.game_translations?.[0];
    titleById.set(g.id, { title: tr?.title ?? g.slug, slug: g.slug });
  }
  return titleById;
}

/** Lists matches with the service role; titles are read through the caller's client. */
export async function listPlatformMatches(
  admin: AdminClient,
  supabase: Client,
  filters: PlatformMatchFilters
) {
  const from = (filters.page - 1) * PLATFORM_MATCH_PAGE_SIZE;
  const to = from + PLATFORM_MATCH_PAGE_SIZE - 1;

  let query = admin
    .from("platform_game_matches")
    .select("platform, source_id, game_id, name, updated_at", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range(from, to);

  if (filters.platform) query = query.eq("platform", filters.platform);
  if (filters.status === "unmatched") query = query.is("game_id", null);
  else if (filters.status === "matched") query = query.not("game_id", "is", null);
  if (filters.search) query = query.ilike("name", `%${filters.search}%`);

  const { data, error, count } = await query;
  if (error) {
    logger.error("Failed to list platform matches", { error });
    return null;
  }

  const rows = (data ?? []) as MatchRow[];
  const titleById = await resolveGameTitles(supabase, rows, filters.locale);
  const matches = rows.map((r) => ({
    platform: r.platform,
    sourceId: r.source_id,
    name: r.name,
    gameId: r.game_id,
    gameTitle: r.game_id ? (titleById.get(r.game_id)?.title ?? null) : null,
    gameSlug: r.game_id ? (titleById.get(r.game_id)?.slug ?? null) : null,
    updatedAt: r.updated_at,
  }));
  return { matches, total: count ?? matches.length };
}

type TargetGame =
  | { status: "resolved"; gameId: string | null }
  | { status: "import_failed"; message: string }
  | { status: "imported_missing" }
  | { status: "game_not_found" };

async function findGameIdByIgdbId(admin: AdminClient, igdbId: number) {
  const { data } = await admin.from("games").select("id").eq("igdb_id", igdbId).maybeSingle();
  return data?.id ?? null;
}

async function resolveTargetGame(
  admin: AdminClient,
  gameId: string | null | undefined,
  igdbId: number | null | undefined
): Promise<TargetGame> {
  if (igdbId) {
    const existingId = await findGameIdByIgdbId(admin, igdbId);
    if (existingId) return { status: "resolved", gameId: existingId };
    const result = await GameImportService.importFromIGDB(igdbId);
    if (!result.success) {
      return { status: "import_failed", message: result.error || "IGDB import failed" };
    }
    const createdId = await findGameIdByIgdbId(admin, igdbId);
    return createdId ? { status: "resolved", gameId: createdId } : { status: "imported_missing" };
  }
  if (gameId) {
    const { data: game } = await admin.from("games").select("id").eq("id", gameId).maybeSingle();
    return game ? { status: "resolved", gameId } : { status: "game_not_found" };
  }
  return { status: "resolved", gameId: null };
}

export interface LinkPlatformMatchInput {
  platform: string;
  sourceId: string;
  gameId?: string | null;
  igdbId?: number | null;
}

export type LinkPlatformMatchResult =
  | { status: "linked"; gameId: string | null; backfilled: number }
  | Exclude<TargetGame, { status: "resolved" }>
  | { status: "update_failed" };

/** Links (or clears) a match, then backfills the libraries of users who reported the title. */
export async function linkPlatformMatch(
  admin: AdminClient,
  input: LinkPlatformMatchInput
): Promise<LinkPlatformMatchResult> {
  const { platform, sourceId } = input;
  const target = await resolveTargetGame(admin, input.gameId, input.igdbId);
  if (target.status !== "resolved") return target;
  const finalGameId = target.gameId;

  const { error } = await admin
    .from("platform_game_matches")
    .update({ game_id: finalGameId, updated_at: new Date().toISOString() })
    .eq("platform", platform)
    .eq("source_id", sourceId);
  if (error) {
    logger.error("Failed to update platform match", { error, platform, sourceId });
    return { status: "update_failed" };
  }

  const backfilled = finalGameId ? await backfillMatch(admin, platform, sourceId, finalGameId) : 0;
  return { status: "linked", gameId: finalGameId, backfilled };
}
