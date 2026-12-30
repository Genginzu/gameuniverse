import { NextResponse } from "next/server";
import { z } from "zod";
import { defineRoute } from "@/lib/api/route";
import { withJobLock } from "@/lib/api/withJobLock";
import { runGlobalSyncBatch } from "@/lib/services/global-sync/syncBatch";

const syncBatchSchema = z.object({
  /** Games that already failed during the current run, left for the next one. */
  skipIgdbIds: z.array(z.number().int().positive()).max(10000).optional(),
});

/**
 * POST /api/admin/global-sync/sync   Body: { skipIgdbIds? }
 * Phase 1: Lightweight import — game + translation + genres/companies/platforms.
 * No color extraction, no screenshots/artworks/videos/age ratings.
 * Processes up to 3 games per request, one at a time.
 */
export const POST = defineRoute({ auth: "admin", body: syncBatchSchema }, async ({ body }) =>
  withJobLock("global-sync:sync", async () => {
    const batch = await runGlobalSyncBatch(body.skipIgdbIds ?? []);

    if (batch.status === "fetch_failed") {
      return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
    }

    const { results, done, remaining } = batch;
    return NextResponse.json({ results, done, remaining });
  })
);
