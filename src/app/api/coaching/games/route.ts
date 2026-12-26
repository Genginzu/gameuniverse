import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { findCoachIdByPlayer } from "@/lib/services/coaching/coachIdentity";
import { createCoachGame, listCoachGames } from "@/lib/services/coaching/coachGameService";

const coachGameBodySchema = z.looseObject({
  gameId: z.unknown().optional(),
  rankLevel: z.unknown().optional(),
  hoursExperience: z.unknown().optional(),
  specialties: z.unknown().optional(),
});

export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();

  const coachId = await findCoachIdByPlayer(supabase, user.id);
  if (!coachId) throw notFound("Coach profile not found");

  const result = await listCoachGames(supabase, coachId);
  if (!result.ok) {
    logger.error("Error fetching coach games", { error: result.error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  return NextResponse.json({ games: result.value });
});

export const POST = defineRoute(
  { auth: "required", rateLimit: "coachingProfile", body: coachGameBodySchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();

    const coachId = await findCoachIdByPlayer(supabase, user.id);
    if (!coachId) {
      return NextResponse.json({ error: "Coach profile required" }, { status: 400 });
    }

    const result = await createCoachGame(supabase, coachId, body);
    if (!result.ok) {
      logger.error("Error creating coach game", { error: result.error });
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }

    return NextResponse.json({ game: result.value }, { status: 201 });
  }
);
