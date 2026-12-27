/**
 * POST /api/admin/esport/full-sync
 *
 * Inserts a new full-sync job row in `pandascore_sync_jobs` with
 * status='pending', then immediately invokes the
 * `pandascore-full-sync` Edge Function with the job id so the first
 * chunk starts right away. Subsequent chunks are self-rescheduled by
 * the Edge Function itself.
 *
 * Returns the jobId so the admin UI can poll its progress via
 * GET /api/admin/esport/sync-jobs.
 *
 * Body (optional): { game?: string, entity?: 'teams'|'players'|'tournaments'|'matches' }
 *   - game: filter PandaScore queries by videogame title
 *   - entity: when set, the job's kind is 'entity' and the Edge Function
 *     only walks that entity's cursor keys. When omitted, kind is 'full'.
 */

import { NextResponse } from "next/server";
import { conflict, defineRoute } from "@/lib/api/route";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { isSyncJobEntity } from "@/lib/pandascore/sync-progress";
import { startFullSync } from "@/lib/services/esport/adminSyncJobs";

export const dynamic = "force-dynamic";

export const POST = defineRoute(
  { auth: "admin", rateLimit: "adminEsportSync" },
  async ({ request }) => {
    // Read by hand: a malformed or missing body must still start an unfiltered full sync.
    const body = await request.json().catch(() => ({}));
    const game = typeof body.game === "string" ? body.game : null;
    const rawEntity: unknown = body.entity;
    const entity = isSyncJobEntity(rawEntity) ? rawEntity : null;

    const result = await startFullSync(getSupabaseAdmin(), { game, entity });

    if (result.status === "in_progress") {
      throw conflict("A sync job is already in progress", {
        existingJobId: result.existingJobId,
        existingStatus: result.existingStatus,
      });
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to create sync job" }, { status: 500 });
    }

    return NextResponse.json({ jobId: result.jobId }, { status: 201 });
  }
);
