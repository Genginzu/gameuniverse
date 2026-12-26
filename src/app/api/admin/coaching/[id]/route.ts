import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { coachActionUpdates, updateAdminCoach } from "@/lib/services/adminCoachingService";

const coachActionSchema = z.object({
  action: z.unknown().optional(),
  reason: z.unknown().optional(),
});

/**
 * PATCH /api/admin/coaching/[id] — Admin actions: verify, suspend, unsuspend.
 * coach_profiles only lets owners update their row, so the admin check runs
 * first and the update uses the service-role client (issue #385).
 */
export const PATCH = defineRoute(
  { auth: "admin", body: coachActionSchema },
  async ({ params, body }) => {
    const { action, reason } = body;
    const updates = coachActionUpdates(action, reason);
    if (!updates) throw validationError(undefined, "Invalid action");

    const result = await updateAdminCoach(getSupabaseAdmin(), params.id, updates);
    if (result === "failed")
      return NextResponse.json({ error: "Failed to update" }, { status: 500 });
    if (result === "not_found") throw notFound("Coach not found");
    return NextResponse.json({ success: true, action });
  }
);
