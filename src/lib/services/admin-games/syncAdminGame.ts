/**
 * Forced IGDB sync of one or every tracked field of a game
 * (`/api/admin/games/[id]/sync`). The metascore comes from Metacritic first,
 * IGDB only when Metacritic has no score.
 */
import "server-only";
import { syncAllGameFields, syncGameField, type SyncResult } from "@/lib/services/igdb-sync";
import { fetchMetacriticScore } from "@/lib/services/metacriticService";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";
import type { TrackableField } from "@/types/admin-games";

interface SyncedGame {
  id: string;
  slug: string;
  igdb_id: number | null;
  last_synced_at: string | null;
  updated_at: string | null;
}

export type AdminGameSyncOutcome =
  | { status: "not_found" }
  | { status: "not_linked" }
  | { status: "failed"; error?: string }
  | {
      status: "synced";
      syncedFields: TrackableField[];
      game: SyncedGame | null;
      updatedSlug: string | null;
    };

async function syncMetascore(
  supabase: AdminGamesClient,
  gameId: string,
  igdbId: number
): Promise<SyncResult> {
  const { data: gameData } = await supabase.from("games").select("slug").eq("id", gameId).single();

  const slug = gameData?.slug;
  if (slug) {
    const score = await fetchMetacriticScore(slug);
    if (score !== null) {
      await supabase.from("games").update({ metascore: score }).eq("id", gameId);
      return { success: true, syncedFields: ["metascore"] };
    }
  }
  return syncGameField(supabase as never, gameId, igdbId, "metascore");
}

export async function syncAdminGame(
  supabase: AdminGamesClient,
  gameId: string,
  field: TrackableField | null
): Promise<AdminGameSyncOutcome> {
  const { data: game, error: fetchError } = await supabase
    .from("games")
    .select("id, igdb_id")
    .eq("id", gameId)
    .single();

  if (fetchError || !game) return { status: "not_found" };
  if (!game.igdb_id) return { status: "not_linked" };

  let result: SyncResult;
  if (field === "metascore") {
    result = await syncMetascore(supabase, gameId, game.igdb_id);
  } else {
    result = field
      ? await syncGameField(supabase as never, gameId, game.igdb_id, field)
      : await syncAllGameFields(supabase as never, gameId, game.igdb_id);
  }

  if (!result.success) return { status: "failed", error: result.error };

  const { data: updatedGame, error: updatedError } = await supabase
    .from("games")
    .select("id, slug, igdb_id, last_synced_at, updated_at")
    .eq("id", gameId)
    .single();

  return {
    status: "synced",
    syncedFields: result.syncedFields,
    game: updatedError ? null : (updatedGame as SyncedGame | null),
    updatedSlug: updatedGame?.slug ?? null,
  };
}
