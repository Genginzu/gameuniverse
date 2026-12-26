/** Games a coach teaches: list, create, update and delete (RLS scopes writes to the owner). */
import "server-only";

import type { CoachGame } from "@/types/coaching";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

interface CoachGameRow {
  id: string;
  coach_id: string;
  game_id: string;
  rank_level: string | null;
  hours_experience: number;
  specialties: string[];
  is_active: boolean;
  created_at: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  games?: any;
}

export interface CoachGameInput {
  gameId?: unknown;
  rankLevel?: unknown;
  hoursExperience?: unknown;
  specialties?: unknown;
}

export interface CoachGameUpdate {
  rankLevel?: unknown;
  hoursExperience?: unknown;
  specialties?: unknown;
  isActive?: unknown;
}

export type CoachGameResult<T> = { ok: true; value: T } | { ok: false; error: unknown };

function mapRow(row: CoachGameRow): CoachGame {
  const gameData = row.games as
    | {
        id: string;
        slug: string;
        cover_image_url: string | null;
        game_translations: Array<{ title: string }>;
      }
    | undefined;
  return {
    id: row.id,
    coachId: row.coach_id,
    gameId: row.game_id,
    rankLevel: row.rank_level,
    hoursExperience: row.hours_experience,
    specialties: row.specialties,
    isActive: row.is_active,
    createdAt: row.created_at,
    game: gameData
      ? {
          id: gameData.id,
          slug: gameData.slug,
          title: gameData.game_translations?.[0]?.title ?? gameData.slug,
          coverImage: gameData.cover_image_url,
        }
      : undefined,
  };
}

export async function listCoachGames(
  supabase: AnySupabase,
  coachId: string
): Promise<CoachGameResult<CoachGame[]>> {
  const { data: rows, error } = await supabase
    .from("coach_games")
    .select("*, games:game_id(id, slug, cover_image_url, game_translations(title, language_code))")
    .eq("coach_id", coachId);

  if (error) return { ok: false, error };
  return { ok: true, value: (rows || []).map(mapRow) };
}

export async function createCoachGame(
  supabase: AnySupabase,
  coachId: string,
  input: CoachGameInput
): Promise<CoachGameResult<CoachGame>> {
  const { data: row, error } = await supabase
    .from("coach_games")
    .insert({
      coach_id: coachId,
      game_id: input.gameId,
      rank_level: input.rankLevel ?? null,
      hours_experience: input.hoursExperience ?? 0,
      specialties: input.specialties ?? [],
    })
    .select("*")
    .single();

  if (error) return { ok: false, error };
  return { ok: true, value: mapRow(row) };
}

/** Returns the raw updated row, or null when RLS hides it (not found / not yours). */
export async function updateCoachGame(
  supabase: AnySupabase,
  coachGameId: string,
  input: CoachGameUpdate
): Promise<CoachGameResult<Record<string, unknown> | null>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updates: Record<string, any> = {};
  if (input.rankLevel !== undefined) updates.rank_level = input.rankLevel;
  if (input.hoursExperience !== undefined) updates.hours_experience = input.hoursExperience;
  if (input.specialties !== undefined) updates.specialties = input.specialties;
  if (input.isActive !== undefined) updates.is_active = input.isActive;

  const { data: row, error } = await supabase
    .from("coach_games")
    .update(updates)
    .eq("id", coachGameId)
    .select("*")
    .maybeSingle();

  if (error) return { ok: false, error };
  return { ok: true, value: row };
}

/** Returns whether a row was deleted (RLS only lets the owning coach delete). */
export async function deleteCoachGame(
  supabase: AnySupabase,
  coachGameId: string
): Promise<CoachGameResult<boolean>> {
  const { data: deleted, error } = await supabase
    .from("coach_games")
    .delete()
    .eq("id", coachGameId)
    .select("id");

  if (error) return { ok: false, error };
  return { ok: true, value: !!deleted && deleted.length > 0 };
}
