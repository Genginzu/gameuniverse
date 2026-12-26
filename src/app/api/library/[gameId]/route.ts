import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import {
  getLibraryEntry,
  removeLibraryGame,
  updateLibraryEntryStatus,
} from "@/lib/services/library-route/libraryEntry";
import { libraryGameParamsSchema, updateLibraryStatusSchema } from "@/lib/validations/library";

// DELETE /api/library/[gameId] - Remove game from user's library
export const DELETE = defineRoute(
  { auth: "required", rateLimit: "library" },
  async ({ user, params }) => {
    const { gameId } = params;
    if (!gameId) {
      throw validationError(undefined, "Game ID is required");
    }

    const supabase = await createRouteHandlerClient();
    if (!(await removeLibraryGame(supabase, user.id, gameId))) {
      return NextResponse.json({ error: "Failed to remove game from library" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }
);

// GET /api/library/[gameId] - Check if game is in user's library
export const GET = defineRoute({ auth: "required" }, async ({ user, params }) => {
  const { gameId } = params;
  if (!gameId) {
    throw validationError(undefined, "Game ID is required");
  }

  const supabase = await createRouteHandlerClient();
  const entry = await getLibraryEntry(supabase, user.id, gameId);
  if (entry.status === "error") {
    return NextResponse.json({ error: "Failed to check library status" }, { status: 500 });
  }
  return NextResponse.json({
    inLibrary: entry.inLibrary,
    status: entry.libraryStatus,
    addedAt: entry.addedAt,
  });
});

// PATCH /api/library/[gameId] - Change the status of a game of the user's library
export const PATCH = defineRoute(
  {
    auth: "required",
    rateLimit: "library",
    params: libraryGameParamsSchema,
    body: updateLibraryStatusSchema,
  },
  async ({ user, params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateLibraryEntryStatus(supabase, user.id, params.gameId, body.status);
    if (result === "error") {
      return NextResponse.json({ error: "Failed to update library status" }, { status: 500 });
    }
    // Status changes only apply to games already in the library.
    if (result === "not_in_library") throw notFound("Game not in library");
    return NextResponse.json({ inLibrary: true, status: body.status });
  }
);
