import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { handleApiError, parseArrayParam, parsePaginationParams } from "@/lib/api-utils";
import { logger } from "@/lib/logger";
import {
  listCharacters,
  type CharacterListingResult,
} from "@/lib/services/character-catalog/characterListing";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  let result: CharacterListingResult;
  try {
    const { searchParams } = new URL(request.url);
    const supabase = await createRouteHandlerClient();
    result = await listCharacters(supabase, {
      search: searchParams.get("search") || "",
      roles: parseArrayParam(searchParams.get("roles")),
      platforms: parseArrayParam(searchParams.get("platforms")),
      ...parsePaginationParams(searchParams),
      locale: searchParams.get("locale") || "fr",
    });
  } catch (error) {
    logger.error("Error in characters API", { error });
    return NextResponse.json(handleApiError(error, "Failed to fetch characters"), { status: 500 });
  }

  if (result.status === "error") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json(result.body);
});
