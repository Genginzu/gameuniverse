import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { findCoachIdByPlayer } from "@/lib/services/coaching/coachIdentity";
import {
  createCoachAvailability,
  listCoachAvailabilities,
} from "@/lib/services/coaching/coachAvailabilityService";

const availabilityBodySchema = z.looseObject({
  dayOfWeek: z.unknown().optional(),
  startTime: z.unknown().optional(),
  endTime: z.unknown().optional(),
  timezone: z.unknown().optional(),
  isRecurring: z.unknown().optional(),
  specificDate: z.unknown().optional(),
});

export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();

  const coachId = await findCoachIdByPlayer(supabase, user.id);
  if (!coachId) return NextResponse.json({ availabilities: [] });

  const result = await listCoachAvailabilities(supabase, coachId);
  if (!result.ok) {
    logger.error("Error fetching coach availabilities", { error: result.error });
    return NextResponse.json({ error: "Failed to fetch availabilities" }, { status: 500 });
  }

  return NextResponse.json({ availabilities: result.value });
});

export const POST = defineRoute(
  { auth: "required", rateLimit: "coachingProfile", body: availabilityBodySchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();

    const coachId = await findCoachIdByPlayer(supabase, user.id);
    if (!coachId) throw notFound("Coach profile not found");

    const { dayOfWeek, startTime, endTime } = body;
    if (dayOfWeek === undefined || dayOfWeek === null || !startTime || !endTime) {
      throw validationError(undefined, "Missing required fields");
    }

    const result = await createCoachAvailability(supabase, coachId, body);
    if (!result.ok) {
      logger.error("Error creating coach availability", { error: result.error });
      return NextResponse.json({ error: "Failed to create availability" }, { status: 500 });
    }

    return NextResponse.json({ availability: result.value }, { status: 201 });
  }
);
