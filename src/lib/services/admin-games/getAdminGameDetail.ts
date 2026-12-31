import "server-only";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { logger } from "@/lib/logger";
import { loadAdminGameMetadata } from "@/lib/services/adminGameMetadata";
import { queryAdminGameDetail } from "@/lib/services/admin-games/adminGameDetailQuery";
import { mapAdminGameDetail } from "@/lib/services/admin-games/mapAdminGameDetail";
import { loadGameMusic } from "@/lib/services/admin-games/gameMusic";
import {
  errorFailure,
  notFoundFailure,
  succeed,
  type AdminGameResult,
} from "@/lib/services/admin-games/result";

/** Detailed game data for admin editing, with music and IGDB metadata (best-effort). */
export async function getAdminGameDetail(
  gameId: string
): Promise<AdminGameResult<Record<string, unknown>>> {
  const supabase = await createRouteHandlerClient();

  const { data: game, error } = await queryAdminGameDetail(supabase, gameId);

  if (error) {
    logger.error("Error fetching admin game details", { error });

    if (error.code === "PGRST116") {
      return notFoundFailure("Game not found");
    }

    return errorFailure("Failed to fetch game details");
  }

  if (!game) {
    return notFoundFailure("Game not found");
  }

  const adminGameData = mapAdminGameDetail(game);

  // Fetch music data separately (table may not exist yet)
  const { loaded: musicLoaded, music } = await loadGameMusic(supabase, gameId);
  if (music) adminGameData.music = music;
  if (!musicLoaded) adminGameData.music_loaded = false;

  // IGDB metadata (tables of migration 20261026000001), best-effort
  try {
    adminGameData.metadata = await loadAdminGameMetadata(supabase, gameId);
  } catch (metadataError) {
    logger.warn("Game metadata not available", { gameId, error: metadataError });
  }

  return succeed(adminGameData);
}
