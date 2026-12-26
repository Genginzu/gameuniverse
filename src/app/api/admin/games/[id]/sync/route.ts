import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { isTrackableField } from "@/lib/services/igdb-fields/registry";
import { syncAdminGame } from "@/lib/services/admin-games/syncAdminGame";
import { revalidateGamePages } from "@/lib/isr/revalidatePages";

const syncGameSchema = z.object({
  field: z.string().optional(),
});

/**
 * POST /api/admin/games/[id]/sync
 * Synchronise un ou tous les champs d'un jeu depuis IGDB.
 *
 * Body : { field?: string }
 * - Si field est fourni : sync ce champ uniquement
 * - Si field est absent : sync forcée de tous les champs
 *
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5
 */
export const POST = defineRoute(
  { auth: "admin", body: syncGameSchema },
  async ({ params, body }) => {
    const { id: gameId } = params;

    if (!gameId) {
      throw validationError(undefined, "Game ID is required");
    }

    const { field } = body;
    const requestedField = isTrackableField(field) ? field : null;
    if (field && !requestedField) {
      throw validationError(undefined, `Invalid field: ${field}`);
    }

    const supabase = await createRouteHandlerClient();
    const outcome = await syncAdminGame(supabase, gameId, requestedField);

    if (outcome.status === "not_found") throw notFound("Game not found");
    if (outcome.status === "not_linked") {
      throw validationError(undefined, "Ce jeu n'est pas lié à IGDB");
    }
    if (outcome.status === "failed") {
      return NextResponse.json({ error: outcome.error }, { status: 502 });
    }

    if (outcome.updatedSlug) {
      revalidateGamePages([outcome.updatedSlug]);
    }

    return NextResponse.json({
      success: true,
      syncedFields: outcome.syncedFields,
      game: outcome.game,
    });
  }
);
