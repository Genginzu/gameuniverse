/**
 * POST /api/internal/revalidate-games
 *
 * Internal callback invoked by the `igdb-processor` Edge Function after a
 * webhook event changed (or deleted) a game, so its ISR page refreshes on
 * the next visit instead of after the hourly revalidation.
 *
 * Body: { slugs: string[] }
 * Authentication: shared EDGE_CALLBACK_SECRET (x-edge-callback-secret header).
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { revalidateGamePages } from "@/lib/isr/revalidateGamePages";
import { verifyEdgeCallbackSecret } from "@/lib/security/verifyInternalSecret";

export const dynamic = "force-dynamic";

const bodySchema = z.object({
  slugs: z
    .array(
      z
        .string()
        .min(1)
        .max(200)
        .regex(/^[^/?#\s]+$/)
    )
    .min(1)
    .max(100),
});

export async function POST(request: NextRequest) {
  const denied = verifyEdgeCallbackSecret(request);
  if (denied) return denied;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body: slugs required" }, { status: 400 });
  }

  revalidateGamePages(parsed.data.slugs);
  return NextResponse.json({ ok: true, revalidated: parsed.data.slugs.length });
}
