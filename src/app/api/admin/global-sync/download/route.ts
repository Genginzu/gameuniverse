import { NextResponse } from "next/server";
import { z } from "zod";
import { defineRoute } from "@/lib/api/route";
import { withJobLock } from "@/lib/api/withJobLock";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { downloadGlobalSyncBatch } from "@/lib/services/global-sync/downloadBatch";

const downloadBodySchema = z.object({
  afterId: z.any(),
  year: z.number().int().min(1950).max(2100).nullable().optional(),
});

/**
 * POST /api/admin/global-sync/download
 * Fetches one batch of 500 games from IGDB using cursor-based pagination,
 * matches them against our DB, and inserts into igdb_global_sync.
 * Existing entries are skipped (ignoreDuplicates) to preserve their sync state.
 * Body: { afterId: number, year?: number | null } (year limits the batch to
 * games first released that year; null or missing means every year)
 * Returns: { inserted: number, hasMore: boolean, lastId: number }
 */
export const POST = defineRoute({ auth: "admin", body: downloadBodySchema }, async ({ body }) =>
  withJobLock("global-sync:download", async () => {
    const afterId = parseInt(body.afterId ?? "0", 10);

    const result = await downloadGlobalSyncBatch(getSupabaseAdmin(), afterId, body.year ?? null);
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to insert batch" }, { status: 500 });
    }

    return NextResponse.json({
      inserted: result.inserted,
      hasMore: result.hasMore,
      lastId: result.lastId,
    });
  })
);
