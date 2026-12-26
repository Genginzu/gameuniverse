import { NextResponse } from "next/server";

import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import {
  getCharacterDetail,
  type CharacterDetailResult,
} from "@/lib/services/character-catalog/characterDetail";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const locale = new URL(request.url).searchParams.get("locale") || "fr";
  if (!params.slug) throw validationError(undefined, "Character slug is required");

  let result: CharacterDetailResult;
  try {
    const supabase = await createRouteHandlerClient();
    result = await getCharacterDetail(supabase, params.slug, locale);
  } catch (error) {
    logger.error("Error in character details API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  if (result.status === "not_found") throw notFound("Character not found");
  if (result.status === "error") {
    return NextResponse.json({ error: "Failed to fetch character details" }, { status: 500 });
  }
  return NextResponse.json(result.character);
});
