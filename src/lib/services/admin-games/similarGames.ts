/** Admin CRUD of the similar games of a game (`/api/admin/games/[id]/similar-games`). */
import "server-only";
import { logger } from "@/lib/logger";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";
import {
  loadGameSummaries,
  type AdminGameSummary as SimilarGameSummary,
} from "@/lib/services/admin-games/gameSummaries";

interface SimilarGameRow {
  id: string;
  similar_igdb_id: number;
  similar_game_id: string | null;
  display_order: number;
}

export interface ResolvedSimilarGame {
  id: string;
  similarIgdbId: number;
  displayOrder: number;
  game: SimilarGameSummary | null;
}

export type AddSimilarGameResult =
  | { status: "added"; id: string }
  | { status: "not_found" }
  | { status: "self" }
  | { status: "duplicate" }
  | { status: "failed" };

export async function listSimilarGames(
  supabase: AdminGamesClient,
  gameId: string
): Promise<ResolvedSimilarGame[] | null> {
  const { data, error } = await supabase
    .from("game_similar_games")
    .select("id, similar_igdb_id, similar_game_id, display_order")
    .eq("game_id", gameId)
    .order("display_order", { ascending: true });

  if (error) {
    logger.error("Failed to fetch similar games", { error });
    return null;
  }

  const rows = data as SimilarGameRow[];
  const resolvedIds = rows
    .map((row) => row.similar_game_id)
    .filter((id): id is string => id !== null);
  const summaries = await loadGameSummaries(supabase, resolvedIds);

  return rows.map((row) => ({
    id: row.id,
    similarIgdbId: row.similar_igdb_id,
    displayOrder: row.display_order,
    game: row.similar_game_id ? (summaries.get(row.similar_game_id) ?? null) : null,
  }));
}

async function nextDisplayOrder(supabase: AdminGamesClient, gameId: string): Promise<number> {
  const { data: existing } = await supabase
    .from("game_similar_games")
    .select("display_order")
    .eq("game_id", gameId)
    .order("display_order", { ascending: false })
    .limit(1);

  return existing && existing.length > 0
    ? (existing[0] as { display_order: number }).display_order + 1
    : 0;
}

export async function addSimilarGame(
  supabase: AdminGamesClient,
  gameId: string,
  gameSlug: string
): Promise<AddSimilarGameResult> {
  const { data: targetGame, error: findError } = await supabase
    .from("games")
    .select("id, igdb_id")
    .eq("slug", gameSlug)
    .single();

  if (findError || !targetGame) return { status: "not_found" };
  if (targetGame.id === gameId) return { status: "self" };

  const { data: inserted, error: insertError } = await supabase
    .from("game_similar_games")
    .insert({
      game_id: gameId,
      similar_igdb_id: targetGame.igdb_id ?? 0,
      similar_game_id: targetGame.id,
      display_order: await nextDisplayOrder(supabase, gameId),
    })
    .select("id")
    .single();

  if (insertError) {
    if (insertError.code === "23505") return { status: "duplicate" };
    logger.error("Failed to add similar game", { error: insertError });
    return { status: "failed" };
  }
  return { status: "added", id: (inserted as { id: string }).id };
}

export async function removeSimilarGame(
  supabase: AdminGamesClient,
  gameId: string,
  entryId: string
): Promise<boolean> {
  const { error } = await supabase
    .from("game_similar_games")
    .delete()
    .eq("id", entryId)
    .eq("game_id", gameId);

  if (error) {
    logger.error("Failed to delete similar game", { error });
    return false;
  }
  return true;
}
