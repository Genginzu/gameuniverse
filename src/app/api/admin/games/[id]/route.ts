import { defineRoute, validationError } from "@/lib/api/route";
import { resultResponse } from "@/lib/api/adminGameResponse";
import { updateGameSchema } from "@/lib/validations/game";
import { logger } from "@/lib/logger";
import { getAdminGameDetail } from "@/lib/services/admin-games/getAdminGameDetail";
import { updateAdminGame } from "@/lib/services/admin-games/updateAdminGame";
import { deleteAdminGame } from "@/lib/services/admin-games/deleteAdminGame";

function requireGameId(params: Record<string, string>) {
  const { id: gameId } = params;
  if (!gameId) {
    throw validationError(undefined, "Game ID is required");
  }
  return gameId;
}

/**
 * GET /api/admin/games/[id] - Get detailed game data for admin editing
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) =>
  resultResponse(await getAdminGameDetail(requireGameId(params)))
);

/**
 * PUT /api/admin/games/[id] - Update a game
 */
export const PUT = defineRoute({ auth: "admin" }, async ({ request, user, params }) => {
  const gameId = requireGameId(params);

  const body = await request.json();

  // Validate input data
  const validationResult = updateGameSchema.safeParse({ id: gameId, ...body });

  if (!validationResult.success) {
    logger.error("Game update validation failed", {
      gameId,
      issues: validationResult.error.issues,
    });
    throw validationError(validationResult.error.issues, "Invalid input data");
  }

  return resultResponse(await updateAdminGame(gameId, validationResult.data, user.id));
});

/**
 * DELETE /api/admin/games/[id] - Delete a game with complete cleanup
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) =>
  resultResponse(await deleteAdminGame(requireGameId(params)))
);
