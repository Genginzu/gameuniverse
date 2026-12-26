import { NextResponse } from "next/server";

import { defineRoute, notFound } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getFranchiseDetail } from "@/lib/services/franchiseService";
import { createRouteHandlerClient } from "@/lib/supabase-server";

/** GET /api/franchises/[slug]?locale= — a franchise (or IGDB collection) with its games in release order. */
export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  let franchise: Awaited<ReturnType<typeof getFranchiseDetail>>;
  try {
    const locale = new URL(request.url).searchParams.get("locale") || "fr";
    const supabase = await createRouteHandlerClient();
    franchise = await getFranchiseDetail(supabase, params.slug, locale);
  } catch (error) {
    logger.error("Error in franchise detail API", { error });
    return NextResponse.json({ error: "Failed to fetch franchise" }, { status: 500 });
  }
  if (!franchise) throw notFound("Franchise not found");
  return NextResponse.json(franchise);
});
