/**
 * Admin creation form pre-filled from an IGDB game (`/api/admin/games/igdb-prefill/[igdbId]`).
 * Nothing is written: the admin edits the form and creates the game normally,
 * without an IGDB link. Age ratings, versions, prices and playtimes stay empty.
 */
import "server-only";
import { IGDBService } from "@/lib/services/igdbService";
import { extractColorsFromCover } from "@/lib/utils/color-extraction";
import { emptyGameFormData } from "@/lib/utils/game-form-defaults";
import { mapIgdbPrefillBase } from "@/lib/services/admin-games/igdbPrefillMapping";
import { resolveIgdbPrefillReferences } from "@/lib/services/admin-games/igdbPrefillLookups";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";
import type { GameDuplicateSource } from "@/types/admin-games";

export async function buildIgdbPrefill(
  supabase: AdminGamesClient,
  igdbId: number
): Promise<GameDuplicateSource | null> {
  const igdbGame = await IGDBService.getGameDetails(igdbId);
  if (!igdbGame) return null;

  const base = mapIgdbPrefillBase(igdbGame);
  const [references, colors] = await Promise.all([
    resolveIgdbPrefillReferences(supabase, igdbGame),
    base.cover_image_url ? extractColorsFromCover(base.cover_image_url) : null,
  ]);

  return {
    formData: {
      ...emptyGameFormData("en"),
      ...base,
      ...references.fields,
      ...(colors ?? {}),
    },
    companies: references.companies,
    sourceTitle: igdbGame.name,
  };
}
