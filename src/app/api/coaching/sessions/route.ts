import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { coachingSessionRequested } from "@/lib/services/notifications";
import { bookCoachingSession } from "@/lib/services/coaching/coachSessionService";
import { listUserSessions } from "@/lib/services/coaching/coachSessionListService";
import { createCoachingSessionSchema } from "@/lib/validations/coaching-session";

/**
 * POST /api/coaching/sessions
 * Create a coaching session request. Auth required (student = current user).
 */
export const POST = defineRoute(
  { auth: "required", rateLimit: "coachingBooking", body: createCoachingSessionSchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await bookCoachingSession(supabase, user.id, body);

    if (!result.ok) {
      switch (result.reason) {
        case "coach_not_found":
          throw notFound("Coach not found");
        case "coach_inactive":
          return NextResponse.json({ error: "Coach is not active" }, { status: 400 });
        case "own_coaching":
          return NextResponse.json({ error: "Cannot book your own coaching" }, { status: 400 });
        case "invalid_pricing":
          return NextResponse.json({ error: "Invalid pricing for this coach" }, { status: 400 });
        case "insert_failed":
          logger.error("Error creating coaching session", { error: result.error });
          return NextResponse.json({ error: "Failed to create session" }, { status: 500 });
      }
    }

    await coachingSessionRequested({
      sessionId: result.session.id,
      studentId: user.id,
      coachProfileId: body.coachId,
    });

    return NextResponse.json({ session: result.session }, { status: 201 });
  }
);

/**
 * GET /api/coaching/sessions
 * List sessions for the current user. Query params: role, status, page, limit.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user, request }) => {
  const supabase = await createRouteHandlerClient();

  const { searchParams } = new URL(request.url);
  const role = searchParams.get("role") || "student";
  const status = searchParams.get("status");
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit")) || 20));

  const result = await listUserSessions(supabase, user.id, { role, status, page, limit });
  if (!result.ok) {
    logger.error("Error fetching coaching sessions", { error: result.error });
    return NextResponse.json({ error: "Failed to fetch sessions" }, { status: 500 });
  }

  return NextResponse.json({ sessions: result.sessions, total: result.total, page, limit });
});
