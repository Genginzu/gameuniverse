/** Background IGDB sync of one game started by `POST /api/games/[slug]/sync`. */
import "server-only";

import { logger } from "@/lib/logger";
import { syncAllGameFields } from "@/lib/services/igdb-sync";

/** Fire-and-forget: the outcome is only logged (metascore comes from Metacritic via igdb-sync). */
export function startGameSync(supabase: unknown, slug: string, gameId: string, igdbId: number) {
  syncAllGameFields(supabase as never, gameId, igdbId, "respect-overrides")
    .then((result) => {
      if (result.success) {
        logger.info(`Background sync completed for game ${slug}`, {
          syncedFields: result.syncedFields,
        });
      } else {
        logger.error(`Background sync failed for game ${slug}`, { error: result.error });
      }
    })
    .catch((error) => {
      logger.error(`Background sync error for game ${slug}`, { error });
    });
}
