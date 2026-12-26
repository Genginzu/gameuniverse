import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { deleteCoachGame, updateCoachGame } from "@/lib/services/coaching/coachGameService";

const coachGameUpdateSchema = z.looseObject({
  rankLevel: z.unknown().optional(),
  hoursExperience: z.unknown().optional(),
  specialties: z.unknown().optional(),
  isActive: z.unknown().optional(),
});

export const PATCH = defineRoute(
  { auth: "required", rateLimit: "coachingProfile", body: coachGameUpdateSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const { gameId } = params;

    const result = await updateCoachGame(supabase, gameId, body);
    if (!result.ok) {
      logger.error("Error updating coach game", { error: result.error, gameId });
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    if (!result.value) throw notFound("Not found");

    return NextResponse.json({ game: result.value });
  }
);

export const DELETE = defineRoute({ auth: "required" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const { gameId } = params;

  const result = await deleteCoachGame(supabase, gameId);
  if (!result.ok) {
    logger.error("Error deleting coach game", { error: result.error, gameId });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  if (!result.value) throw notFound("Not found");

  return NextResponse.json({ success: true });
});
