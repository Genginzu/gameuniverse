import { NextResponse } from "next/server";
import { getActiveSuspension } from "@/lib/services/suspensionGuard";
import { defineRoute } from "@/lib/api/route";
import type { MySuspensionResponse } from "@/types/report";

/** GET /api/players/me/suspension — Signed-in user: current suspension status. */
export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const suspension = await getActiveSuspension(user.id);
  const body: MySuspensionResponse = suspension
    ? { suspended: true, until: suspension.until }
    : { suspended: false, until: null };

  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
});
