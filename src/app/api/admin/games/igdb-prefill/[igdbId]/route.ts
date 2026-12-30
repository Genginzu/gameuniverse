import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { buildIgdbPrefill } from "@/lib/services/admin-games/buildIgdbPrefill";
import { logger } from "@/lib/logger";

/**
 * GET /api/admin/games/igdb-prefill/[igdbId]
 * Admin game form data built from an IGDB game, to pre-fill the creation form
 * ("duplicate a game"). Read-only: nothing is imported.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const igdbId = Number(params.igdbId);
  if (!Number.isInteger(igdbId) || igdbId <= 0) {
    throw validationError(undefined, "Invalid IGDB id");
  }

  const supabase = await createRouteHandlerClient();
  let prefill;
  try {
    prefill = await buildIgdbPrefill(supabase, igdbId);
  } catch (error) {
    logger.error("IGDB prefill failed", { igdbId, error });
    return NextResponse.json({ error: "IGDB prefill failed" }, { status: 502 });
  }
  if (!prefill) throw notFound("IGDB game not found");
  return NextResponse.json(prefill);
});
