import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { GAME_COUNT_RANGES } from "@/types/player";
import { parsePaginationParams, handleApiError } from "@/lib/api-utils";
import { defineRoute, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search") || "";
  const gameCountRange = searchParams.get("gameCountRange") || undefined;
  const { page, limit } = parsePaginationParams(searchParams);

  if (gameCountRange && !(gameCountRange in GAME_COUNT_RANGES)) {
    throw validationError(undefined, "Invalid gameCountRange parameter", {
      validValues: Object.keys(GAME_COUNT_RANGES),
    });
  }

  try {
    const result = await PlayerService.fetchPlayersFromDB({
      search,
      gameCountRange,
      page,
      limit,
    });

    return NextResponse.json(result);
  } catch (error) {
    logger.error("Error in players API", { error });
    const errorResponse = handleApiError(error, "Failed to fetch players");
    return NextResponse.json(errorResponse, { status: 500 });
  }
});
