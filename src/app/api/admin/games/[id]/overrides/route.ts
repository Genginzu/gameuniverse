import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";
import { resultResponse } from "@/lib/api/adminGameResponse";
import { listGameFieldOverrides } from "@/lib/services/admin-games/gameFieldOverridesList";

/**
 * GET /api/admin/games/[id]/overrides
 * Retourne la liste des overrides (champs modifiés manuellement) pour un jeu.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id: gameId } = params;

  if (!gameId) {
    throw validationError(undefined, "Game ID is required");
  }

  const supabase = await createRouteHandlerClient();
  return resultResponse(await listGameFieldOverrides(supabase, gameId));
});
