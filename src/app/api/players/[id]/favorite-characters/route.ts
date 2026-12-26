import { NextResponse } from "next/server";
import { CharacterFavoriteService } from "@/lib/services/characterFavoriteService";
import { defineRoute, validationError } from "@/lib/api/route";

/**
 * GET /api/players/[id]/favorite-characters — Favoris publics d'un joueur.
 * Pas d'authentification requise.
 * Retourne : { characters: CharacterFavoriteSummary[] }
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const { id: playerId } = params;

  if (!playerId) throw validationError(undefined, "Player ID is required");

  const locale = request.nextUrl.searchParams.get("locale") || "fr";
  const characters = await CharacterFavoriteService.getPlayerFavorites(playerId, locale);

  return NextResponse.json({ characters });
});
