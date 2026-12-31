/** Admin reads and links of IGDB webhook events (`/api/admin/webhooks/events/*`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";

export interface WebhookEventFilters {
  entityType: string | null;
  eventType: string | null;
  status: string | null;
  notImported: boolean;
  page: number;
  limit: number;
}

type EventRow = Record<string, unknown>;
type NamedEntity = { name: string; slug: string };

async function fetchGameNames(supabase: SupabaseClient, gameIds: string[]) {
  const gameMap = new Map<string, NamedEntity>();
  if (gameIds.length === 0) return gameMap;
  const { data: games } = await supabase
    .from("games")
    .select("id, slug, game_translations(title)")
    .in("id", [...new Set(gameIds)]);
  for (const game of (games ?? []) as {
    id: string;
    slug: string;
    game_translations: { title: string }[];
  }[]) {
    gameMap.set(game.id, {
      name: game.game_translations?.[0]?.title ?? game.slug,
      slug: game.slug,
    });
  }
  return gameMap;
}

async function fetchCharacterNames(supabase: SupabaseClient, characterIds: string[]) {
  const charMap = new Map<string, NamedEntity>();
  if (characterIds.length === 0) return charMap;
  const { data: characters } = await supabase
    .from("characters")
    .select("id, slug, character_translations(name)")
    .in("id", [...new Set(characterIds)]);
  for (const char of (characters ?? []) as {
    id: string;
    slug: string;
    character_translations: { name: string }[];
  }[]) {
    charMap.set(char.id, {
      name: char.character_translations?.[0]?.name ?? char.slug,
      slug: char.slug,
    });
  }
  return charMap;
}

/** Adds game/character names; falls back to the payload name for games not imported yet. */
async function enrichEventsWithNames(supabase: SupabaseClient, events: EventRow[]) {
  if (events.length === 0) return [];
  const gameMap = await fetchGameNames(
    supabase,
    events.map((e) => e.game_id).filter(Boolean) as string[]
  );
  const charMap = await fetchCharacterNames(
    supabase,
    events.map((e) => e.character_id).filter(Boolean) as string[]
  );

  return events.map(({ payload_name: payloadNameValue, ...event }) => {
    const gameInfo = event.game_id ? gameMap.get(event.game_id as string) : null;
    const charInfo = event.character_id ? charMap.get(event.character_id as string) : null;
    const payloadName = !gameInfo
      ? ((payloadNameValue as string | null | undefined) ?? null)
      : null;
    return {
      ...event,
      game_name: gameInfo?.name ?? payloadName,
      game_slug: gameInfo?.slug ?? null,
      character_name: charInfo?.name ?? null,
      character_slug: charInfo?.slug ?? null,
    };
  });
}

/** Enrichment is best-effort: on failure the raw events are returned with null names. */
async function enrichOrFallback(supabase: SupabaseClient, events: EventRow[]) {
  try {
    return await enrichEventsWithNames(supabase, events);
  } catch (enrichError) {
    logger.error("Failed to enrich webhook events with names", { error: enrichError });
    return events.map((event) => ({
      ...event,
      game_name: null,
      game_slug: null,
      character_name: null,
      character_slug: null,
    }));
  }
}

const EVENT_LIST_COLUMNS =
  "id, event_type, entity_type, igdb_id, game_id, character_id, status, error_message, processed_at, created_at, payload_name:payload->>name";

export async function listWebhookEvents(
  supabase: SupabaseClient,
  filters: WebhookEventFilters
): Promise<{ ok: true; events: EventRow[]; total: number } | { ok: false; details: string }> {
  const { entityType, eventType, status, notImported, page, limit } = filters;
  const offset = (page - 1) * limit;

  // count "estimated" avoids a full COUNT(*) that can hit statement_timeout on this table.
  // The list only needs the payload name: the full JSON stays out of the response.
  // list_priority (generated column): needs review first, then games to import, then the rest.
  let query = supabase
    .from("igdb_webhook_events")
    .select(EVENT_LIST_COLUMNS, { count: "estimated" })
    .order("list_priority", { ascending: true })
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (entityType) query = query.eq("entity_type", entityType);
  if (eventType) query = query.eq("event_type", eventType);
  if (status) query = query.eq("status", status);
  if (notImported) query = query.is("game_id", null);

  const { data: events, count, error } = await query;
  if (error) {
    logger.error("Failed to fetch webhook events", { error, filters });
    return { ok: false, details: error.message };
  }
  return { ok: true, events: await enrichOrFallback(supabase, events ?? []), total: count ?? 0 };
}

/** Links the unlinked events of an IGDB id to a local game (service-role client). */
export async function linkWebhookEventsToGame(
  admin: SupabaseClient,
  igdbId: number,
  gameId: string
): Promise<void> {
  await admin
    .from("igdb_webhook_events")
    .update({ game_id: gameId })
    .eq("igdb_id", igdbId)
    .is("game_id", null);
}

const NOT_IMPORTED_PAGE_SIZE = 1000;

/** Distinct IGDB ids of game events without a local game, newest first. */
export async function listNotImportedIgdbIds(
  supabase: SupabaseClient,
  limit: number
): Promise<{ ok: true; igdbIds: number[]; total: number } | { ok: false; message: string }> {
  const seen = new Set<number>();
  const uniqueIds: number[] = [];
  let offset = 0;
  let hasMore = true;

  while (hasMore && uniqueIds.length < limit) {
    const { data, error } = await supabase
      .from("igdb_webhook_events")
      .select("igdb_id")
      .eq("entity_type", "games")
      .is("game_id", null)
      .order("created_at", { ascending: false })
      .range(offset, offset + NOT_IMPORTED_PAGE_SIZE - 1);
    if (error) return { ok: false, message: error.message };
    if (!data || data.length === 0) break;

    for (const row of data) {
      if (seen.has(row.igdb_id)) continue;
      seen.add(row.igdb_id);
      uniqueIds.push(row.igdb_id);
      if (uniqueIds.length >= limit) break;
    }
    offset += NOT_IMPORTED_PAGE_SIZE;
    if (data.length < NOT_IMPORTED_PAGE_SIZE) hasMore = false;
  }
  return { ok: true, igdbIds: uniqueIds, total: seen.size };
}
