import { defineRoute, validationError } from "@/lib/api/route";
import { resultResponse } from "@/lib/api/adminGameResponse";
import {
  createGameSchema,
  bulkGameOperationSchema,
  adminGameQuerySchema,
} from "@/lib/validations/game";
import { listAdminGames } from "@/lib/services/admin-games/listAdminGames";
import { createAdminGame } from "@/lib/services/admin-games/createAdminGame";
import { bulkDeleteGames, bulkUpdateGames } from "@/lib/services/admin-games/bulkGameOperations";

/**
 * GET /api/admin/games - List games with admin-specific data
 */
export const GET = defineRoute(
  { auth: "admin", query: adminGameQuerySchema },
  async ({ query }) => resultResponse(await listAdminGames(query))
);

/**
 * POST /api/admin/games - Create a new game
 */
export const POST = defineRoute({ auth: "admin", body: createGameSchema }, async ({ body }) =>
  resultResponse(await createAdminGame(body), 201)
);

/**
 * PATCH /api/admin/games - Bulk operations on games
 */
export const PATCH = defineRoute(
  { auth: "admin", body: bulkGameOperationSchema },
  async ({ body }) => {
    const { operation, game_ids, data } = body;

    if (operation === "delete") {
      return resultResponse(await bulkDeleteGames(game_ids));
    }
    if (operation === "update" && data) {
      return resultResponse(await bulkUpdateGames(game_ids, data));
    }

    throw validationError(undefined, "Invalid operation or missing data");
  }
);
