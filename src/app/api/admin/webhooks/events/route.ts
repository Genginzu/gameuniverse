/**
 * Admin API: List IGDB webhook events
 * GET /api/admin/webhooks/events?entityType=games&eventType=update&status=received&page=1&limit=20
 */

import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listWebhookEvents } from "@/lib/services/adminWebhookEventService";

// La table igdb_webhook_events grossit très vite (un INSERT par webhook IGDB).
// On force le rendu dynamique et on accorde une marge confortable au Edge runtime
// pour absorber les éventuels pics de latence sur Supabase.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") ?? "1", 10));
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, parseInt(searchParams.get("limit") ?? String(DEFAULT_LIMIT), 10))
  );

  const supabase = await createRouteHandlerClient();
  const result = await listWebhookEvents(supabase, {
    entityType: searchParams.get("entityType"),
    eventType: searchParams.get("eventType"),
    status: searchParams.get("status"),
    notImported: searchParams.get("notImported") === "true",
    page,
    limit,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: "Failed to fetch events", details: result.details },
      { status: 500 }
    );
  }

  return NextResponse.json({
    events: result.events,
    pagination: {
      page,
      limit,
      total: result.total,
      totalPages: Math.ceil(result.total / limit),
    },
  });
});
