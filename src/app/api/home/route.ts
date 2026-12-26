import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getHomeFeed } from "@/lib/services/home/homeFeed";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  try {
    const locale = new URL(request.url).searchParams.get("locale") || "fr";
    const supabase = await createRouteHandlerClient();
    return NextResponse.json(await getHomeFeed(supabase, locale));
  } catch (error) {
    logger.error("Error in home API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
});
