import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { addGameToLibrary } from "@/lib/services/library-route/addGameToLibrary";
import { listLibraryGames } from "@/lib/services/library-route/listLibraryGames";
import { parseLibraryQueryParams } from "@/lib/utils/libraryQueryParams";
import { libraryStatusSchema } from "@/lib/validations/library";
import { routing } from "@/i18n/routing";

/** Translation locale of `GET /api/library` (`?locale=`), the default locale otherwise. */
function resolveLocale(searchParams: URLSearchParams): string {
  const requested = searchParams.get("locale");
  return routing.locales.find((locale) => locale === requested) ?? routing.defaultLocale;
}

// GET /api/library - Get user's library.
// Optional `?status=` and `?limit=` keep small views (e.g. the home "continue
// playing" rail) from loading every game with all its embeds, which can exceed
// the database statement timeout on large libraries.
export async function GET(request: NextRequest) {
  try {
    const supabase = await createRouteHandlerClient();
    const { status, limit } = parseLibraryQueryParams(request.nextUrl.searchParams);
    const locale = resolveLocale(request.nextUrl.searchParams);

    // Get authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await listLibraryGames(supabase, user.id, { status, limit, locale });
    if (result.status === "error") {
      return NextResponse.json({ error: "Failed to fetch library" }, { status: 500 });
    }

    return NextResponse.json({ games: result.games });
  } catch (error) {
    logger.error("Error in library API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

// Field values are checked in the handler so the dedicated 400 message stays unchanged.
const addToLibrarySchema = z.object({
  gameId: z.any().optional(),
  status: z.any().optional(),
});

// POST /api/library - Add game to user's library (or to the wishlist with
// `status: "wishlist"`: wanted but not bought yet).
export const POST = defineRoute(
  { auth: "required", rateLimit: "library", body: addToLibrarySchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();
    const { gameId } = body;

    if (!gameId) {
      throw validationError(undefined, "Game ID is required");
    }

    const parsedStatus = libraryStatusSchema.safeParse(body.status ?? "owned");
    if (!parsedStatus.success) {
      throw validationError(parsedStatus.error.issues, "Invalid library status");
    }

    const result = await addGameToLibrary(supabase, user.id, gameId, parsedStatus.data);
    switch (result.status) {
      case "game_not_found":
        throw notFound("Game not found");
      case "unavailable":
        return NextResponse.json(
          { error: "Library feature not available yet. Please contact administrator." },
          { status: 503 }
        );
      case "duplicate":
        throw conflict("Game already in library");
      case "error":
        return NextResponse.json({ error: "Failed to add game to library" }, { status: 500 });
      case "ok":
        return NextResponse.json({ success: true, data: result.data });
    }
  }
);
