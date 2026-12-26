/** Favorite state and public favorite count of a character (`/api/characters/[slug]/favorite`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { CharacterFavoriteService } from "@/lib/services/characterFavoriteService";
import { untypedTable } from "@/lib/utils/untypedTable";

import { resolveCharacterId } from "./resolveCharacterId";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Client = SupabaseClient<any>;

export type CharacterFavoriteStatus =
  | { isFavorite: false }
  | { isFavorite: true; favoritedAt: string };

const NO_ROWS = "PGRST116";
const TABLE_MISSING = "PGRST205";

/** Number of users who favorited the character, or null when the slug is unknown. */
export async function getCharacterFavoriteCount(
  supabase: Client,
  slug: string
): Promise<number | null> {
  const characterId = await resolveCharacterId(supabase, slug);
  if (!characterId) return null;
  return CharacterFavoriteService.getFavoriteCount(characterId);
}

export async function getCharacterFavoriteStatus(
  supabase: Client,
  userId: string,
  characterId: string
): Promise<CharacterFavoriteStatus> {
  const { data, error } = await untypedTable(supabase, "character_favorites")
    .select("created_at")
    .eq("user_id", userId)
    .eq("character_id", characterId)
    .single();

  if (error && error.code !== NO_ROWS) {
    if (error.code === TABLE_MISSING) return { isFavorite: false };
    throw error;
  }

  if (data) {
    return { isFavorite: true, favoritedAt: (data as { created_at: string }).created_at };
  }
  return { isFavorite: false };
}
