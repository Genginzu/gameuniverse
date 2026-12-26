import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { listGenres, type GenreListingResult } from "@/lib/services/game-catalog/genreListing";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  let result: GenreListingResult;
  try {
    const locale = new URL(request.url).searchParams.get("locale") || "fr";
    const supabase = await createRouteHandlerClient();
    result = await listGenres(supabase, locale);
  } catch (error) {
    logger.error("Error in genres API", { error });
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }

  if (result.status === "error") {
    return NextResponse.json(
      { error: "Failed to fetch genres", details: result.error },
      { status: 500 }
    );
  }
  return NextResponse.json(result.body);
});
