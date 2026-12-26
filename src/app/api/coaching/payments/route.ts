import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, forbidden } from "@/lib/api/route";
import { findCoachIdByPlayer } from "@/lib/services/coaching/coachIdentity";
import { listCoachPayments } from "@/lib/services/coaching/coachPaymentService";

/** GET /api/coaching/payments — Paginated payment history for the current coach */
export const GET = defineRoute({ auth: "required" }, async ({ user, request }) => {
  const supabase = await createRouteHandlerClient();

  const coachId = await findCoachIdByPlayer(supabase, user.id);
  if (!coachId) throw forbidden("Not a coach");

  const page = Number(request.nextUrl.searchParams.get("page")) || 1;
  const limit = Math.min(Number(request.nextUrl.searchParams.get("limit")) || 10, 50);

  const { payments, total } = await listCoachPayments(supabase, coachId, page, limit);
  return NextResponse.json({ payments, total, page, limit });
});
