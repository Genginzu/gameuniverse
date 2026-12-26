import { NextResponse } from "next/server";

import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getPlayerDetail } from "@/lib/services/esportPlayerService";

export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const playerId = parseInt(params.id, 10);
  if (isNaN(playerId)) throw validationError(undefined, "Invalid player ID");

  let player: Awaited<ReturnType<typeof getPlayerDetail>>;
  try {
    player = await getPlayerDetail(playerId);
  } catch (error) {
    logger.error("Error in esport player detail API", { error });
    return NextResponse.json({ error: "Failed to fetch player" }, { status: 500 });
  }
  if (!player) throw notFound("Player not found");
  return NextResponse.json({ player });
});
