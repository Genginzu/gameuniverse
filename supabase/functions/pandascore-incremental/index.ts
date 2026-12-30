/**
 * PandaScore incremental sync — Supabase Edge Function.
 *
 * Endpoint:
 *   POST /functions/v1/pandascore-incremental
 *
 * Triggers:
 *   1. pg_cron every 5 minutes (default authenticated invocation)
 *   2. Vercel admin route /api/admin/esport/incremental-sync (proxy)
 *
 * Behaviour:
 *   - Acquires an applicative lock on pandascore_sync_state (auto-released
 *     after 6 minutes if a previous run crashed).
 *   - Reads the `since` cursor from pandascore_sync_state.last_incremental_at.
 *     On first run (NULL), uses a 24-hour default window so we don't pull
 *     everything.
 *   - Calls /additions, /changes, /deletions in parallel with `since` and
 *     paginates up to MAX_INCIDENTS_PER_TYPE per category.
 *   - Dispatches to sync-by-ids handlers for upsert; bulk-deletes for
 *     deletions. Order: teams → tournaments → players → matches (FK order).
 *   - Writes a pandascore_sync_logs row for audit.
 *   - Ids that fail (fetch by id, upsert) or exceed the per-type cap go to
 *     the pandascore_retry_ids queue; each run retries the queued ids with
 *     its own delta and drops them once synced.
 *   - Advances the cursor to `now()` on success only. On failure, leaves
 *     the cursor untouched so the next run retries the same delta. A failed
 *     incident fetch (429, 5xx, network) fails the run before any upsert:
 *     the log row is `failed` with the reason (`[rate_limited]`, …) in
 *     error_message and the response is 429 (rate limit) or 500.
 *
 * Returns 200 with a JSON body so callers (cron pg_net, admin route) can
 * surface the result. The response contains `{ ok, skipped?, results, since }`.
 */

import { logger } from "../_shared/logger.ts";
import { getSupabaseAdmin } from "../_shared/supabase-admin.ts";
import { getAdditions, getChanges, getDeletions } from "../_shared/pandascore/client.ts";
import { fetchAllPages, SyncErrorCollector } from "../_shared/pandascore/helpers.ts";
import {
  findIncidentFailure,
  IncidentFetchError,
  incrementalFailureStatus,
} from "../_shared/pandascore/sync-run/index.ts";
import type { PandaScoreIncident, PandaScoreListParams } from "../_shared/pandascore/types.ts";
import { acquireLock, releaseLock } from "./lib/lock.ts";
import {
  applyRetryChanges,
  loadRetryEntries,
  planUpserts,
  retryChanges,
} from "./lib/retry-queue.ts";
import {
  completeLogEntry,
  createLogEntry,
  failLogEntry,
  type SyncCounts,
} from "./lib/log-entry.ts";
import {
  deleteByPandaIds,
  syncMatchesByIds,
  syncPlayersByIds,
  syncTeamsByIds,
  syncTournamentsByIds,
} from "./handlers/sync-by-ids.ts";

const ENTITY_TYPES = ["team", "player", "tournament", "match"] as const;
type EntityType = (typeof ENTITY_TYPES)[number];

const TABLE_MAP: Record<EntityType, string> = {
  team: "esport_teams",
  player: "esport_players",
  tournament: "esport_tournaments",
  match: "esport_matches",
};

/** Cap per category. 5 minutes of delta is normally < 100 incidents.
 *  500 leaves comfortable headroom for catch-up after a few missed cron
 *  ticks, while keeping total runtime well under 400s. */
const MAX_INCIDENTS_PER_TYPE = 500;

/** Pages of incidents to fetch per category (per_page=100). 10 pages =
 *  1000 incidents/category, more than enough between two 5-minute ticks. */
const INCIDENTS_MAX_PAGES = 10;

/** Default `since` window on first run (NULL cursor). 24 hours catches up
 *  recent activity without pulling the full backlog. */
const FIRST_RUN_WINDOW_MS = 24 * 60 * 60 * 1000;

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

  const supabase = getSupabaseAdmin();
  const start = Date.now();

  // ── 1. Acquire applicative lock ────────────────────────────────────────
  const lock = await acquireLock(supabase);
  if (!lock.acquired) {
    logger.info("pandascore-incremental: lock held, skipping", {
      heldSince: lock.heldSince,
    });
    return jsonResponse({
      ok: true,
      skipped: true,
      reason: "locked",
      heldSince: lock.heldSince,
      error: lock.error,
    });
  }

  // The cursor used as the `since` parameter for PandaScore Incidents API.
  // On first run (NULL), use a 24h window. We must commit `now()` (not the
  // request time) at the end so we don't miss events that arrive while we run.
  const runStartedAt = new Date();
  const since = lock.since ?? new Date(Date.now() - FIRST_RUN_WINDOW_MS).toISOString();

  // ── 2. Create audit log row ────────────────────────────────────────────
  // Trigger detection: cron jobs use pg_net which sends no special header.
  // Manual admin proxy adds `x-trigger: manual`.
  const trigger = req.headers.get("x-trigger") === "manual" ? "manual" : "cron";
  const logId = await createLogEntry(supabase, trigger);
  const errors = new SyncErrorCollector();

  const counts: SyncCounts = {
    teams: { synced: 0, errors: 0 },
    players: { synced: 0, errors: 0 },
    tournaments: { synced: 0, errors: 0 },
    matches: { synced: 0, errors: 0 },
  };

  try {
    // ── 3. Fetch incidents in parallel ───────────────────────────────────
    const baseParams: PandaScoreListParams = {
      since,
      type: ENTITY_TYPES.join(","),
    };

    const [additionsFetch, changesFetch, deletionsFetch] = await Promise.all([
      fetchAllPages(getAdditions, {
        maxPages: INCIDENTS_MAX_PAGES,
        extra: baseParams as Record<string, string | number>,
        label: "additions",
        errorCollector: errors,
        errorType: "incidents",
      }),
      fetchAllPages(getChanges, {
        maxPages: INCIDENTS_MAX_PAGES,
        extra: baseParams as Record<string, string | number>,
        label: "changes",
        errorCollector: errors,
        errorType: "incidents",
      }),
      fetchAllPages(getDeletions, {
        maxPages: INCIDENTS_MAX_PAGES,
        extra: baseParams as Record<string, string | number>,
        label: "deletions",
        errorCollector: errors,
        errorType: "incidents",
      }),
    ]);

    // A failed fetch (429, 5xx, network, config) leaves a partial delta:
    // fail the run before any upsert so the cursor is not advanced and the
    // next run retries the full window.
    const fetchFailure = findIncidentFailure([
      { label: "additions", failure: additionsFetch.failure },
      { label: "changes", failure: changesFetch.failure },
      { label: "deletions", failure: deletionsFetch.failure },
    ]);
    if (fetchFailure) throw new IncidentFetchError(fetchFailure);

    const additions = additionsFetch.items;
    const changes = changesFetch.items;
    const deletions = deletionsFetch.items;

    logger.info("pandascore-incremental: incidents fetched", {
      since,
      additions: additions.length,
      changes: changes.length,
      deletions: deletions.length,
    });

    // ── 4. Group + dedupe upsert ids by entity type ──────────────────────
    const upsertIdsByType = new Map<EntityType, Set<number>>();
    for (const t of ENTITY_TYPES) upsertIdsByType.set(t, new Set());

    for (const incident of [...additions, ...changes]) {
      const type = incident.type as EntityType;
      if (ENTITY_TYPES.includes(type)) {
        upsertIdsByType.get(type)!.add(incident.id);
      }
    }

    // Queued ids of earlier runs (failed or above the cap) ride along with
    // the fresh delta; fresh ids keep priority under the cap.
    const retryEntries = await loadRetryEntries(supabase);
    const plans = new Map<EntityType, { take: number[]; capped: number[] }>();
    for (const type of ENTITY_TYPES) {
      const retryIds = retryEntries
        .filter((r) => r.entity_type === type)
        .map((r) => r.pandascore_id);
      const plan = planUpserts(
        Array.from(upsertIdsByType.get(type) ?? []),
        retryIds,
        MAX_INCIDENTS_PER_TYPE
      );
      if (plan.capped.length > 0) {
        logger.warn("Capping incidents, queued for the next run", {
          type,
          capped: plan.capped.length,
        });
      }
      plans.set(type, plan);
    }
    const takeIds = (type: EntityType): number[] => plans.get(type)?.take ?? [];

    // ── 5. Sync upserts in FK-safe order ──────────────────────────────────
    const upserted = {
      team: await syncTeamsByIds(supabase, takeIds("team"), errors),
      tournament: await syncTournamentsByIds(supabase, takeIds("tournament"), errors),
      player: await syncPlayersByIds(supabase, takeIds("player"), errors),
      match: await syncMatchesByIds(supabase, takeIds("match"), errors),
    };
    counts.teams = { synced: upserted.team.synced, errors: upserted.team.errors };
    counts.tournaments = { synced: upserted.tournament.synced, errors: upserted.tournament.errors };
    counts.players = { synced: upserted.player.synced, errors: upserted.player.errors };
    counts.matches = { synced: upserted.match.synced, errors: upserted.match.errors };

    // ── 6. Apply deletions (one query per table) ─────────────────────────
    const deletionsByType = new Map<EntityType, number[]>();
    for (const incident of deletions as PandaScoreIncident[]) {
      const type = incident.type as EntityType;
      if (ENTITY_TYPES.includes(type)) {
        const arr = deletionsByType.get(type) ?? [];
        arr.push(incident.id);
        deletionsByType.set(type, arr);
      }
    }
    for (const [type, ids] of deletionsByType) {
      const result = await deleteByPandaIds(supabase, TABLE_MAP[type], ids, errors, type);
      const key = (type === "match" ? "matches" : `${type}s`) as keyof SyncCounts;
      counts[key].synced += result.synced;
      counts[key].errors += result.errors;
    }

    // Update the retry queue: synced ids leave it, failed and capped ids stay.

    for (const type of ENTITY_TYPES) {
      const plan = plans.get(type) ?? { take: [], capped: [] };
      const attemptsOfType = new Map(
        retryEntries
          .filter((r) => r.entity_type === type)
          .map((r) => [r.pandascore_id, r.attempts] as const)
      );
      await applyRetryChanges(
        supabase,
        type,
        retryChanges({
          type,
          take: plan.take,
          failedIds: upserted[type].failedIds ?? [],
          capped: plan.capped,
          deletedIds: deletionsByType.get(type) ?? [],
          previousAttempts: attemptsOfType,
          now: new Date(),
        })
      );
    }

    // ── 7. Persist log + release lock + advance cursor ───────────────────
    const durationMs = Date.now() - start;
    if (logId) {
      await completeLogEntry(supabase, logId, {
        counts,
        durationMs,
        errors,
      });
    }
    await releaseLock(supabase, { advanceCursorTo: runStartedAt.toISOString() });

    logger.info("pandascore-incremental: completed", {
      trigger,
      since,
      durationMs,
      counts,
      errorCount: errors.count,
    });

    return jsonResponse({
      ok: true,
      trigger,
      since,
      durationMs,
      results: counts,
      errors: errors.count,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    const reason = error instanceof IncidentFetchError ? error.reason : null;
    logger.error("pandascore-incremental: failed", { error, reason });

    const durationMs = Date.now() - start;
    if (logId) {
      await failLogEntry(supabase, logId, {
        errorMessage: message,
        durationMs,
        errors,
      });
    }
    // Release the lock but DO NOT advance the cursor: the next run will
    // re-process the same delta.
    await releaseLock(supabase, { advanceCursorTo: null });

    return jsonResponse(
      { ok: false, error: message, reason, since },
      incrementalFailureStatus(reason)
    );
  }
});
