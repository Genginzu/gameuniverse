import { NextResponse } from "next/server";
import { z } from "zod";

import { defineRoute, validationError } from "@/lib/api/route";
import { GlobalSearchService } from "@/lib/services/globalSearchService";
import { logger } from "@/lib/logger";

/** Upper bound per result group, so anonymous callers cannot bulk-scrape players. */
const MAX_GROUP_LIMIT = 20;

/**
 * Zod schema for the GET query string.
 *
 * - `query` is required, ≥ 2 chars after trim.
 * - `locale` defaults to "fr".
 * - All `*Limit` params accept integers in [1, 20]; missing values fall back to
 *   the service's defaults (5 for character/player/team/proPlayer/coach).
 */
const QuerySchema = z.object({
  query: z.string().trim().min(2, "Query must be at least 2 characters long"),
  locale: z.string().trim().min(1).default("fr"),
  charactersLimit: z.coerce.number().int().positive().max(MAX_GROUP_LIMIT).optional(),
  playersLimit: z.coerce.number().int().positive().max(MAX_GROUP_LIMIT).optional(),
  teamsLimit: z.coerce.number().int().positive().max(MAX_GROUP_LIMIT).optional(),
  proPlayersLimit: z.coerce.number().int().positive().max(MAX_GROUP_LIMIT).optional(),
  coachesLimit: z.coerce.number().int().positive().max(MAX_GROUP_LIMIT).optional(),
});

/** Single-valued query string without empty values, fed to Zod. */
function nonEmptyParams(searchParams: URLSearchParams): Record<string, string> {
  const raw: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    if (value !== "") raw[key] = value;
  }
  return raw;
}

/**
 * GET /api/search/global
 *
 * Performs a global search across the 6 supported entity types: games,
 * characters, players (Gamers Universe), esport teams, esport pro players,
 * and coaches. Each source runs in parallel via `Promise.allSettled` so
 * a single backend failure does not break the whole response.
 *
 * Query Parameters:
 * - `query` (required): Search string, ≥ 2 characters after trim
 * - `locale` (optional): "fr" by default
 * - `charactersLimit` / `playersLimit` / `teamsLimit` /
 *   `proPlayersLimit` / `coachesLimit` (optional): Per-group cap.
 *   Games are not capped (returned in full from local DB + IGDB).
 *
 * Search fans out to IGDB + DB: rate limited per user, else per client IP.
 */
export const GET = defineRoute({ auth: "optional", rateLimit: "search" }, async ({ request }) => {
  const parsed = QuerySchema.safeParse(nonEmptyParams(request.nextUrl.searchParams));
  if (!parsed.success) {
    throw validationError(undefined, parsed.error.issues[0]?.message ?? "Invalid query parameters");
  }

  try {
    const result = await GlobalSearchService.search(parsed.data);
    if (result.errors.length > 0) {
      logger.warn("[GlobalSearch] Partial failures", { errors: result.errors });
    }
    return NextResponse.json(GlobalSearchService.toGlobalSearchResponse(result));
  } catch (error) {
    logger.error("Error in global search API", { error });
    return NextResponse.json({ error: "Internal server error during search" }, { status: 500 });
  }
});
