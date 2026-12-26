/**
 * Admin API: Compute diff between a webhook event payload and local DB data.
 * GET /api/admin/webhooks/events/[eventId]/diff
 */

import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { computeWebhookEventDiff } from "@/lib/services/webhookEventDiffService";

export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const outcome = await computeWebhookEventDiff(supabase, params.eventId);

  switch (outcome.status) {
    case "event_not_found":
      throw notFound("Event not found");
    case "not_update":
      throw validationError(undefined, "Diff is only available for update events");
    case "no_game":
      throw validationError(undefined, "No local game linked to this event");
    case "game_not_found":
      throw notFound("Game not found");
    default:
      return NextResponse.json(outcome.result);
  }
});
