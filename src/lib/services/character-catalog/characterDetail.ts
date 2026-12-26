/** Character page payload of `GET /api/characters/[slug]`, read through the caller's client. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { BRAND_COLORS } from "@/lib/utils/brand-colors";
import { pickTranslationWithName } from "@/lib/utils/pickTranslation";
import { untypedTable } from "@/lib/utils/untypedTable";

import {
  fetchGender,
  fetchGenderSpeciesIds,
  fetchRelationships,
  fetchSpecies,
} from "./characterDetailRelations";
import { buildGames, buildMedia, buildPlatforms } from "./characterDetailTransforms";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

const CHARACTER_DETAIL_SELECT = `
  id, slug, main_image, background_image, background_color, created_at, updated_at,
  character_translations(language_code, name, role, description, biography, weapons),
  character_games(
    is_primary,
    games(
      id, slug, cover_image_url, background_image_url, release_date,
      game_translations(title),
      game_platforms(
        platforms(id, slug, icon_url, platform_translations(name, abbreviation, language_code))
      )
    )
  ),
  character_media(
    id, type, url, thumbnail_url, title, description, alt_text, is_featured, display_order
  )
`;

interface CharacterTranslationRow {
  language_code: string;
  name?: string | null;
  role?: string | null;
  description?: string | null;
  biography?: string | null;
  weapons?: string | null;
}

export type CharacterDetailResult =
  | { status: "found"; character: Record<string, unknown> }
  | { status: "not_found" }
  | { status: "error" };

export async function getCharacterDetail(
  supabase: Client,
  slug: string,
  locale: string
): Promise<CharacterDetailResult> {
  const { data, error } = await untypedTable(supabase, "characters")
    .select(CHARACTER_DETAIL_SELECT)
    .eq("slug", slug)
    .single();

  if (error) {
    logger.error("Error fetching character details by slug", { error });
    return error.code === "PGRST116" ? { status: "not_found" } : { status: "error" };
  }
  if (!data) return { status: "not_found" };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const character = data as any;

  logger.info("Character fetched", {
    slug: character.slug,
    translations: character.character_translations,
    gamesCount: character.character_games?.length ?? 0,
  });

  const genderSpeciesIds = await fetchGenderSpeciesIds(supabase, character.id);
  const [genderObj, speciesObj, relationships] = await Promise.all([
    fetchGender(supabase, genderSpeciesIds?.genderId ?? null, locale),
    fetchSpecies(supabase, genderSpeciesIds?.speciesId ?? null, locale),
    fetchRelationships(supabase, character.id, locale),
  ]);

  const translation = pickTranslationWithName(
    character.character_translations as CharacterTranslationRow[],
    locale
  );
  const games = buildGames(character.character_games);
  const primaryGame = games.find((g) => g.isPrimary)?.title || games[0]?.title || undefined;

  return {
    status: "found",
    character: {
      id: character.id,
      slug: character.slug,
      name: translation?.name || character.slug,
      role: translation?.role,
      description: translation?.description,
      biography: translation?.biography,
      weapons: translation?.weapons,
      backgroundColor: character.background_color || BRAND_COLORS.neutral[950],
      ...(genderObj && { gender: genderObj }),
      ...(speciesObj && { species: speciesObj }),
      games,
      primaryGame,
      media: buildMedia(character),
      relationships,
      platforms: buildPlatforms(character.character_games, locale),
      createdAt: character.created_at,
      updatedAt: character.updated_at,
    },
  };
}
