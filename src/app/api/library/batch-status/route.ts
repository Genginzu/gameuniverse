import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";
import { getLibraryBatchStatuses } from "@/lib/services/library-route/libraryStatuses";

// The array check stays in the handler so the dedicated 400 message is unchanged.
const batchStatusSchema = z.object({ gameIds: z.any().optional() });

// POST /api/library/batch-status - Check library status for multiple games at once
export const POST = defineRoute(
  { auth: "required", body: batchStatusSchema },
  async ({ user, body }) => {
    const { gameIds } = body;
    if (!Array.isArray(gameIds) || gameIds.length === 0) {
      throw validationError(undefined, "gameIds array is required");
    }

    const supabase = await createRouteHandlerClient();
    // Limiter à 100 IDs par requête pour éviter les abus
    const result = await getLibraryBatchStatuses(supabase, user.id, gameIds.slice(0, 100));
    if (!result) {
      return NextResponse.json({ error: "Failed to check library status" }, { status: 500 });
    }
    return NextResponse.json(result);
  }
);
