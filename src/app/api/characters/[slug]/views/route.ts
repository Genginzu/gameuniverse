import { NextResponse } from "next/server";

import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { trackCharacterView } from "@/lib/services/character-catalog/characterViews";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import type { ViewTrackingResult } from "@/types/view-tracking";

// view_count drives popularity: rate limited per caller (user id, else client IP).
export const POST = defineRoute({ auth: "optional", rateLimit: "view" }, async ({ params }) => {
  if (!params.slug) throw validationError(undefined, "Slug is required");

  let result: ViewTrackingResult;
  try {
    const supabase = await createRouteHandlerClient();
    result = await trackCharacterView(supabase, getSupabaseAdmin(), params.slug);
  } catch (error) {
    logger.error("Error in character views API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  if (result === "not_found") throw notFound("Character not found");
  if (result === "failed") {
    return NextResponse.json({ error: "Failed to track view" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
});
