/**
 * IGDB Webhook Receiver — Supabase Edge Function.
 *
 * Endpoint:
 *   POST /functions/v1/igdb-webhook?entity={games|characters|popularity_primitives}&method={create|update|delete}
 *
 * Responsibilities:
 *   1. Validate the X-Secret header against IGDB_WEBHOOK_SECRET
 *   2. Validate query params and payload shape
 *   3. Record the event in igdb_webhook_events with status='received'
 *      (record_igdb_webhook_event drops a payload already received in 24 h)
 *   4. Return 200 within seconds — IGDB deactivates webhooks after
 *      5 consecutive failures
 *
 * Processing happens asynchronously: a Postgres trigger on
 * igdb_webhook_events (AFTER INSERT) invokes the igdb-processor
 * Edge Function for actual import / diff / popularity logic.
 *
 * The receiver intentionally does NO heavy work to keep response time low.
 */

import { logger } from "../_shared/logger.ts";
import { getSupabaseAdmin } from "../_shared/supabase-admin.ts";
import { IGDB_ENTITY_TYPES, type WebhookEventType } from "../_shared/igdb-types.ts";

const VALID_METHODS: WebhookEventType[] = ["create", "update", "delete"];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  // Validate secret first to reject unauthorized callers fast.
  const expectedSecret = Deno.env.get("IGDB_WEBHOOK_SECRET");
  if (!expectedSecret) {
    logger.error("IGDB_WEBHOOK_SECRET not configured");
    return jsonResponse({ error: "Server misconfigured" }, 500);
  }

  const secret = req.headers.get("x-secret");
  if (secret !== expectedSecret) {
    logger.warn("Webhook: invalid secret", { received: secret?.slice(0, 4) });
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  try {
    const url = new URL(req.url);
    const entityType = url.searchParams.get("entity");
    const method = url.searchParams.get("method") as WebhookEventType | null;

    if (
      !entityType ||
      !IGDB_ENTITY_TYPES.includes(entityType as (typeof IGDB_ENTITY_TYPES)[number])
    ) {
      return jsonResponse({ error: "Invalid entity type" }, 400);
    }
    if (!method || !VALID_METHODS.includes(method)) {
      return jsonResponse({ error: "Invalid method" }, 400);
    }

    const payload = await req.json();
    if (!payload || typeof payload.id !== "number") {
      return jsonResponse({ error: "Invalid payload: missing id" }, 400);
    }

    const supabase = getSupabaseAdmin();

    // Duplicate deliveries (same payload within 24 h) return the existing event
    // without an INSERT, so the processor trigger does not run them again.
    const { data, error } = await supabase
      .rpc("record_igdb_webhook_event", {
        p_event_type: method,
        p_entity_type: entityType,
        p_igdb_id: payload.id,
        p_payload: payload,
      })
      .single();
    const event = data as { event_id: string; duplicate: boolean } | null;

    if (error || !event) {
      logger.error("Failed to insert webhook event", { error, entityType, method });
      // Always return 200 so IGDB doesn't disable the webhook on transient errors.
      return jsonResponse({ ok: false, error: "Insert failed" }, 200);
    }

    logger.info(event.duplicate ? "Duplicate webhook ignored" : "Webhook received", {
      entityType,
      method,
      igdbId: payload.id,
      eventId: event.event_id,
    });

    return jsonResponse({ ok: true, eventId: event.event_id, duplicate: event.duplicate }, 200);
  } catch (error) {
    logger.error("Webhook receiver error", { error });
    return jsonResponse({ ok: false }, 200);
  }
});
