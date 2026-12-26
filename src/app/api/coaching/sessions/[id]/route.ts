import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, forbidden, notFound } from "@/lib/api/route";
import { getCoachingLifecycle } from "@/lib/services/coaching-lifecycle";
import { getSessionForParticipant } from "@/lib/services/coaching/coachSessionService";
import type { ApplyActionResult, SessionAction } from "@/types/coaching-lifecycle";

const FAILURE_STATUS: Record<Extract<ApplyActionResult, { ok: false }>["reason"], number> = {
  invalid_action: 400,
  not_found: 404,
  forbidden: 403,
  invalid_transition: 409,
  conflict: 409,
};

const sessionUpdateSchema = z.looseObject({
  action: z.unknown().optional(),
  cancellationReason: z.unknown().optional(),
});

/**
 * GET /api/coaching/sessions/[id]
 * Get session detail. Auth required, must be coach or student.
 */
export const GET = defineRoute({ auth: "required" }, async ({ user, params }) => {
  const supabase = await createRouteHandlerClient();

  const result = await getSessionForParticipant(supabase, params.id, user.id);
  if (!result.ok) {
    if (result.reason === "not_found") throw notFound("Session not found");
    throw forbidden("Forbidden");
  }

  return NextResponse.json({ session: result.session, role: result.role });
});

/**
 * PATCH /api/coaching/sessions/[id]
 * Apply a session action through the coaching lifecycle. Body: { action, cancellationReason? }
 * Failure bodies keep the lifecycle reason as `error`, which the client reads.
 */
export const PATCH = defineRoute(
  { auth: "required", rateLimit: "coachingBooking", body: sessionUpdateSchema },
  async ({ user, params, body }) => {
    const result = await getCoachingLifecycle().applyAction({
      sessionId: params.id,
      actorId: user.id,
      action: body.action as SessionAction,
      cancellationReason: body.cancellationReason as string | undefined,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.reason }, { status: FAILURE_STATUS[result.reason] });
    }
    return NextResponse.json({ session: result.session, refund: result.refund ?? null });
  }
);
