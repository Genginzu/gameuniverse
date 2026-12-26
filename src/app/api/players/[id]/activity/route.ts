import { NextResponse } from "next/server";
import { PlayerService } from "@/lib/services/playerService";
import { ActivityServerService } from "@/lib/services/activityServerService";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import type { ActivityEventType } from "@/types/activity";

/** Valid activity event types for filter validation */
const VALID_EVENT_TYPES: Set<string> = new Set<string>([
  "review",
  "comment",
  "library",
  "playtime",
  "favorite",
  "collection",
  "friendship",
]);

/**
 * Parse and validate the page query parameter.
 * Returns 1 for invalid or missing values.
 */
function parsePage(searchParams: URLSearchParams): number {
  const raw = searchParams.get("page");
  if (raw === null) return 1;

  const parsed = parseInt(raw, 10);
  return !isNaN(parsed) && parsed >= 1 ? parsed : 1;
}

/**
 * Parse the type filter query parameter.
 * Returns undefined for invalid or missing values (all events).
 */
function parseTypeFilter(searchParams: URLSearchParams): ActivityEventType | undefined {
  const raw = searchParams.get("type");
  if (raw === null) return undefined;

  return VALID_EVENT_TYPES.has(raw) ? (raw as ActivityEventType) : undefined;
}

/**
 * GET /api/players/[id]/activity — Retourne le flux d'activité paginé d'un joueur.
 *
 * Query params:
 *  - page   (number, default 1)  — numéro de page
 *  - type   (ActivityEventType)  — filtre optionnel par type d'événement
 *  - locale (string, default "fr") — langue pour les traductions
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const { id: playerId } = params;

  if (!PlayerService.validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  const playerExists = await PlayerService.playerExists(playerId);
  if (!playerExists) throw notFound("Player not found");

  const { searchParams } = request.nextUrl;
  const page = parsePage(searchParams);
  const type = parseTypeFilter(searchParams);
  const locale = searchParams.get("locale") || "fr";

  const activityResponse = await ActivityServerService.fetchPlayerActivity(
    playerId,
    locale,
    type,
    page
  );

  return NextResponse.json(activityResponse);
});
