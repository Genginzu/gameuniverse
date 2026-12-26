import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";
import { getCharacterFavoriteStatuses } from "@/lib/services/characterFavoriteStatuses";

// The array check stays in the handler so the dedicated 400 message is unchanged.
const batchStatusSchema = z.object({ slugs: z.any().optional() });

/**
 * POST /api/favorites/characters/batch-status
 * Check favorite status for multiple character slugs at once.
 * Body: { slugs: string[] }
 * Returns: { statuses: Record<string, boolean> } (slug → isFavorite)
 */
export const POST = defineRoute(
  { auth: "required", body: batchStatusSchema },
  async ({ user, body }) => {
    const { slugs } = body;
    if (!Array.isArray(slugs) || slugs.length === 0) {
      throw validationError(undefined, "slugs array is required");
    }

    const supabase = await createRouteHandlerClient();
    const statuses = await getCharacterFavoriteStatuses(supabase, user.id, slugs.slice(0, 100));
    return NextResponse.json({ statuses });
  }
);
