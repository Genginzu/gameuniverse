/**
 * Applies an IGDB webhook update payload to a local game.
 * Covers the 25 reviewed fields, age ratings included (REVIEW_FIELDS).
 *
 * Every field goes through the review policy (webhook-review/field-values.ts):
 *  - IGDB sends nothing        -> local data kept;
 *  - local field empty         -> IGDB value written automatically;
 *  - both differ               -> left for an admin ("review"), unless the
 *                                 admin forces it from the diff page;
 *  - admin override + change   -> review as well.
 *
 * Webhook payloads only carry ids for sub-entities, so the full game is read
 * once from the IGDB API. If that call fails, those fields count as "not
 * sent" and nothing local is touched.
 *
 * The per-field outcome is returned as `diff` and stored on the event, so the
 * admin diff page shows exactly what the processor decided.
 */

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { logger } from "./logger.ts";
import { IGDBService } from "./igdb-service.ts";
import { fetchMetacriticScore } from "./metacritic-service.ts";
import { untypedTable } from "./untyped-table.ts";
import type { IGDBGame } from "./igdb-types.ts";
import {
  type FieldDecision,
  type FieldValue,
  EMPTY_VALUE,
  decideField,
  isEmptyValue,
  isWriteDecision,
  textValue,
} from "./webhook-review/field-values.ts";
import {
  type FieldValues,
  type ReviewField,
  REVIEW_FIELDS,
  VOLATILE_FIELDS,
  incomingFieldValues,
  needsIgdbGame,
} from "./webhook-review/incoming-values.ts";
import { loadLocalFieldValues } from "./webhook-review/local-values.ts";
import { writeFields } from "./webhook-review/field-writers.ts";

export interface ApplyPayloadOptions {
  gameId: string;
  payload: Record<string, unknown>;
  /** Field names to overwrite even when the policy asks for a review */
  forceFields?: Set<string>;
}

export interface ReviewDiffEntry {
  field: ReviewField;
  decision: FieldDecision;
  hasOverride: boolean;
  incoming: { display: string | null; count: number } | null;
  local: { display: string | null; count: number };
}

export interface ApplyPayloadResult {
  appliedFields: string[];
  /** Fields left for an admin: local data differs from IGDB. */
  reviewFields: string[];
  /** Same as reviewFields (kept for the admin apply route contract). */
  skippedFields: string[];
  diff: ReviewDiffEntry[];
  error?: string;
}

/**
 * Payload keys that drive at least one trackable field. If none of these
 * is present in the payload, applying the diff would be a no-op — we
 * skip all DB work to keep the processor cheap (IGDB sends micro-updates
 * that often touch nothing we care about, e.g. popularity).
 */
const TRACKABLE_PAYLOAD_KEYS = [
  "first_release_date",
  "aggregated_rating",
  "cover",
  "slug",
  "name",
  "summary",
  "storyline",
  "artworks",
  "screenshots",
  "videos",
  "genres",
  "platforms",
  "involved_companies",
  "age_ratings",
  "similar_games",
  "themes",
  "game_modes",
  "player_perspectives",
  "franchise",
  "franchises",
  "collections",
  "multiplayer_modes",
  "keywords",
  "game_engines",
  "websites",
  "total_rating",
  "total_rating_count",
] as const;

const TRANSLATION_FIELDS: ReadonlySet<string> = new Set(["name", "summary", "storyline"]);

const EMPTY_RESULT: ApplyPayloadResult = {
  appliedFields: [],
  reviewFields: [],
  skippedFields: [],
  diff: [],
};

function hasTrackableFields(payload: Record<string, unknown>): boolean {
  return TRACKABLE_PAYLOAD_KEYS.some((key) => key in payload);
}

/** True when `set` names the field (EN texts share the "translations" override). */
function namesField(set: Set<string>, field: string): boolean {
  return set.has(field) || (TRANSLATION_FIELDS.has(field) && set.has("translations"));
}

async function fetchIgdbGame(payload: Record<string, unknown>): Promise<IGDBGame | null> {
  const igdbId = payload.id as number | undefined;
  if (!igdbId || !needsIgdbGame(payload)) return null;
  try {
    return await IGDBService.getGameDetails(igdbId);
  } catch (error) {
    logger.warn("Webhook: IGDB game fetch failed, id-only fields kept", {
      igdbId,
      error: String(error),
    });
    return null;
  }
}

/** Metacritic is only queried to fill an empty metascore. */
async function incomingMetascore(
  payload: Record<string, unknown>,
  local: FieldValues
): Promise<FieldValue | undefined> {
  if (!("aggregated_rating" in payload) || !isEmptyValue(local.metascore)) return undefined;
  const slug = local.slug?.display;
  if (!slug) return undefined;
  const score = await fetchMetacriticScore(slug);
  return score !== null ? textValue(score) : undefined;
}

const shown = (value: FieldValue) => ({ display: value.display, count: value.count });

export async function applyWebhookPayload(
  supabase: SupabaseClient,
  { gameId, payload, forceFields = new Set() }: ApplyPayloadOptions
): Promise<ApplyPayloadResult> {
  if (!hasTrackableFields(payload)) {
    logger.info("Webhook payload has no trackable fields, skipping", {
      gameId,
      payloadKeys: Object.keys(payload).slice(0, 8),
    });
    return EMPTY_RESULT;
  }

  const [overridesRes, igdbGame] = await Promise.all([
    untypedTable(supabase, "game_field_overrides").select("field_name").eq("game_id", gameId),
    fetchIgdbGame(payload),
  ]);
  const overrides = new Set<string>(
    (overridesRes.data ?? []).map((o: { field_name: string }) => o.field_name)
  );

  const incoming = incomingFieldValues(payload, igdbGame);
  // Every field is listed (absent ones as "kept") so the diff page is complete.
  const local = await loadLocalFieldValues(supabase, gameId, [...REVIEW_FIELDS]);
  const metascore = await incomingMetascore(payload, local);
  if (metascore) incoming.metascore = metascore;

  const diff: ReviewDiffEntry[] = [];
  for (const field of REVIEW_FIELDS) {
    const hasOverride = namesField(overrides, field);
    const decision = decideField({
      incoming: incoming[field],
      local: local[field] ?? EMPTY_VALUE,
      hasOverride,
      forced: namesField(forceFields, field),
      volatile: VOLATILE_FIELDS.has(field),
    });
    const incomingValue = incoming[field];
    diff.push({
      field,
      decision,
      hasOverride,
      incoming: incomingValue && !isEmptyValue(incomingValue) ? shown(incomingValue) : null,
      local: shown(local[field] ?? EMPTY_VALUE),
    });
  }

  const toWrite = diff.filter((entry) => isWriteDecision(entry.decision)).map((e) => e.field);
  let applied: string[] = [];
  try {
    applied = await writeFields(supabase, gameId, toWrite, { game: igdbGame, payload, incoming });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error("Failed to apply webhook game update", { gameId, error: message });
    return { ...EMPTY_RESULT, diff, error: message };
  }

  const reviewFields = diff.filter((entry) => entry.decision === "review").map((e) => e.field);
  return { appliedFields: applied, reviewFields, skippedFields: reviewFields, diff };
}
