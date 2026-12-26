import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listNotImportedIgdbIds } from "@/lib/services/adminWebhookEventService";

/**
 * GET /api/admin/webhooks/events/not-imported-ids?limit=20
 * Returns distinct igdb_ids of game webhook events with no local game_id.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(10000, Math.max(1, parseInt(searchParams.get("limit") ?? "20", 10)));

  const supabase = await createRouteHandlerClient();
  const result = await listNotImportedIgdbIds(supabase, limit);
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

  return NextResponse.json({ igdbIds: result.igdbIds, total: result.total });
});
