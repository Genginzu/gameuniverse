import { NextResponse } from "next/server";

import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { rewardActivity } from "@/lib/services/activityRewards";
import {
  getCharacterFavoriteStatus,
  type CharacterFavoriteStatus,
} from "@/lib/services/character-catalog/characterFavoriteStatus";
import { resolveCharacterId } from "@/lib/services/character-catalog/resolveCharacterId";
import { CharacterFavoriteService } from "@/lib/services/characterFavoriteService";
import { createRouteHandlerClient } from "@/lib/supabase-server";

// POST /api/characters/[slug]/favorite — Ajouter aux favoris
export const POST = defineRoute(
  { auth: "required", rateLimit: "favorite" },
  async ({ user, params }) => {
    const supabase = await createRouteHandlerClient();
    const characterId = await resolveCharacterId(supabase, params.slug);

    if (!characterId) {
      throw notFound("Character not found");
    }

    try {
      await CharacterFavoriteService.addFavorite(characterId, user.id);
    } catch (error: unknown) {
      if ((error as { code?: string }).code === "23505") {
        throw conflict("Already favorited");
      }
      throw error;
    }

    await rewardActivity({ kind: "character_favorited", userId: user.id, characterId });

    return NextResponse.json({ success: true });
  }
);

// DELETE /api/characters/[slug]/favorite — Retirer des favoris
export const DELETE = defineRoute(
  { auth: "required", rateLimit: "favorite" },
  async ({ user, params }) => {
    const supabase = await createRouteHandlerClient();
    const characterId = await resolveCharacterId(supabase, params.slug);

    if (!characterId) {
      throw notFound("Character not found");
    }

    await CharacterFavoriteService.removeFavorite(characterId, user.id);

    return NextResponse.json({ success: true });
  }
);

// GET /api/characters/[slug]/favorite — Statut du favori pour l'utilisateur courant
export const GET = defineRoute({ auth: "required" }, async ({ user, params }) => {
  let status: CharacterFavoriteStatus | null;
  try {
    const supabase = await createRouteHandlerClient();
    const characterId = await resolveCharacterId(supabase, params.slug);
    status = characterId ? await getCharacterFavoriteStatus(supabase, user.id, characterId) : null;
  } catch (error) {
    logger.error("Error in favorite GET API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
  if (!status) throw notFound("Character not found");
  return NextResponse.json(status);
});
