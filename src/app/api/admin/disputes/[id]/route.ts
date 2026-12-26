import { NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, notFound } from "@/lib/api/route";
import { updateDisputeStatus } from "@/lib/services/adminDisputeService";

const disputeActionSchema = z.object({
  action: z.enum(["resolve", "dismiss", "investigate"]),
  adminNotes: z.unknown().optional(),
});

/**
 * PATCH /api/admin/disputes/[id] — Admin: resolve or dismiss a dispute.
 * coaching_disputes has no UPDATE policy, so the admin check runs first and the
 * update uses the service-role client (issue #385).
 */
export const PATCH = defineRoute(
  { auth: "admin", body: disputeActionSchema },
  async ({ user, params, body }) => {
    const outcome = await updateDisputeStatus(getSupabaseAdmin(), {
      id: params.id,
      action: body.action,
      adminNotes: body.adminNotes,
      adminId: user.id,
    });
    if (outcome === "failed") {
      return NextResponse.json({ error: "Failed to update" }, { status: 500 });
    }
    if (outcome === "not_found") throw notFound("Dispute not found");

    return NextResponse.json({ success: true });
  }
);
