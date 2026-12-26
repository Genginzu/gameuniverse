import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound, validationError } from "@/lib/api/route";
import {
  addSimilarGame,
  listSimilarGames,
  removeSimilarGame,
} from "@/lib/services/admin-games/similarGames";

const addSimilarGameSchema = z.object({
  gameSlug: z.string().min(1),
});

/** GET — list similar games for a game */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const similarGames = await listSimilarGames(supabase, params.id);
  if (!similarGames) {
    return NextResponse.json({ error: "Failed to fetch similar games" }, { status: 500 });
  }
  return NextResponse.json(similarGames);
});

/** POST — add a similar game by slug (local game) */
export const POST = defineRoute(
  { auth: "admin", body: addSimilarGameSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await addSimilarGame(supabase, params.id, body.gameSlug);

    if (result.status === "not_found") throw notFound("Game not found");
    if (result.status === "self") {
      throw validationError(undefined, "Cannot add a game as similar to itself");
    }
    if (result.status === "duplicate") throw conflict("This game is already in similar games");
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to add similar game" }, { status: 500 });
    }

    return NextResponse.json({ id: result.id }, { status: 201 });
  }
);

/** DELETE — remove a similar game entry */
export const DELETE = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const { searchParams } = new URL(request.url);
  const entryId = searchParams.get("entryId");

  if (!entryId) {
    throw validationError(undefined, "entryId query param is required");
  }

  const supabase = await createRouteHandlerClient();
  if (!(await removeSimilarGame(supabase, params.id, entryId))) {
    return NextResponse.json({ error: "Failed to delete similar game" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
});
