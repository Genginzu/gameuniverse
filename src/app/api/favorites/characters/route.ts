import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { CharacterFavoriteService } from "@/lib/services/characterFavoriteService";

/**
 * GET /api/favorites/characters — Liste des personnages favoris de l'utilisateur courant.
 * Requiert authentification.
 * Retourne : { characters: CharacterFavoriteSummary[] }
 */
export const GET = defineRoute({ auth: "required" }, async ({ request, user }) => {
  const locale = request.nextUrl.searchParams.get("locale") || "fr";
  const characters = await CharacterFavoriteService.getUserFavorites(user.id, locale);
  return NextResponse.json({ characters });
});
