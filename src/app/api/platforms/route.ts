import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { listPlatforms } from "@/lib/services/game-catalog/platformListing";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const locale = new URL(request.url).searchParams.get("locale") || "fr";
  let platforms: Awaited<ReturnType<typeof listPlatforms>>;
  try {
    const supabase = await createRouteHandlerClient();
    platforms = await listPlatforms(supabase, locale);
  } catch (error) {
    logger.error("Error in platforms API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  if (!platforms) {
    return NextResponse.json({ error: "Failed to fetch platforms" }, { status: 500 });
  }
  return NextResponse.json({ platforms, locale });
});
