import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getCoachSlots } from "@/lib/services/coaching/coachPublicProfileService";

/** GET /api/coaching/[username]/slots?date=YYYY-MM-DD — a coach's slots for that day. */
export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const { username } = params;
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw validationError(undefined, "Missing or invalid date param (YYYY-MM-DD)");
  }

  const dayOfWeek = new Date(date).getUTCDay();

  const supabase = await createRouteHandlerClient();
  const result = await getCoachSlots(supabase, username, dayOfWeek);

  if (!result.ok) {
    if (result.reason === "coach_not_found") throw notFound("Coach not found");
    logger.error("Error fetching coach slots", { error: result.error, username });
    return NextResponse.json({ error: "Failed to fetch slots" }, { status: 500 });
  }

  return NextResponse.json({ slots: result.slots, date, dayOfWeek });
});
