import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { defineRoute, forbidden, validationError } from "@/lib/api/route";
import { createDispute, listAdminDisputes } from "@/lib/services/adminDisputeService";

const createDisputeSchema = z.looseObject({
  sessionId: z.unknown().optional(),
  reportedId: z.unknown().optional(),
  reason: z.unknown().optional(),
  description: z.unknown().optional(),
});

/**
 * GET /api/admin/disputes — Admin: list disputes.
 * coaching_disputes RLS only exposes a user's own disputes, so the admin check
 * runs first and the query uses the service-role client (issue #385).
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const status = request.nextUrl.searchParams.get("status") || "open";
  const disputes = await listAdminDisputes(getSupabaseAdmin(), status);
  if (!disputes) {
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
  return NextResponse.json({ disputes });
});

/** POST /api/admin/disputes — User: create a dispute/report */
export const POST = defineRoute(
  { auth: "required", rateLimit: "report", body: createDisputeSchema },
  async ({ user, body }) => {
    const { sessionId, reportedId, reason, description } = body;
    if (!sessionId || !reportedId || !reason)
      throw validationError(undefined, "sessionId, reportedId and reason required");

    const supabase = await createRouteHandlerClient();
    const result = await createDispute(supabase, {
      sessionId,
      reporterId: user.id,
      reportedId,
      reason,
      description,
    });

    if (result.status === "forbidden") throw forbidden("Forbidden");
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to create" }, { status: 500 });
    }
    return NextResponse.json({ dispute: result.dispute }, { status: 201 });
  }
);
