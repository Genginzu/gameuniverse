/** Pricing tiers of the current coach's games: list, create, update, delete with ownership checks. */
import "server-only";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

export interface PricingInput {
  coachGameId?: unknown;
  sessionType?: unknown;
  priceAmount?: unknown;
  priceCurrency?: unknown;
  durationMinutes?: unknown;
}

export interface PricingUpdate {
  priceAmount?: unknown;
  durationMinutes?: unknown;
  isActive?: unknown;
}

export type PricingResult<T> = { ok: true; value: T } | { ok: false; error: unknown };

function mapPricing(data: AnySupabase) {
  return {
    id: data.id,
    coachGameId: data.coach_game_id,
    sessionType: data.session_type,
    priceAmount: data.price_amount,
    priceCurrency: data.price_currency,
    durationMinutes: data.duration_minutes,
    isActive: data.is_active,
    createdAt: data.created_at,
  };
}

export async function listCoachPricing(supabase: AnySupabase, coachId: string) {
  const { data, error } = await supabase
    .from("coach_pricing")
    .select(
      "*, coach_games!inner(id, coach_id, game_id, games:game_id(slug, cover_image_url, game_translations(title, language_code)))"
    )
    .eq("coach_games.coach_id", coachId);

  if (error) return { ok: false as const, error };

  const pricing = (data || []).map((row: AnySupabase) => {
    const game = row.coach_games?.games;
    const title = game?.game_translations?.[0]?.title ?? game?.slug ?? "";
    return {
      ...mapPricing(row),
      gameTitle: title,
      gameCoverImage: game?.cover_image_url ?? null,
    };
  });
  return { ok: true as const, value: pricing };
}

/** Whether the coach_game belongs to the given player. */
export async function isOwnedCoachGame(
  supabase: AnySupabase,
  coachGameId: unknown,
  playerId: string
): Promise<boolean> {
  const { data: coachGame } = await supabase
    .from("coach_games")
    .select("id, coach_id, coach_profiles!inner(player_id)")
    .eq("id", coachGameId)
    .eq("coach_profiles.player_id", playerId)
    .single();
  return !!coachGame;
}

export async function createCoachPricing(
  supabase: AnySupabase,
  input: PricingInput
): Promise<PricingResult<ReturnType<typeof mapPricing>>> {
  const { data, error } = await supabase
    .from("coach_pricing")
    .insert({
      coach_game_id: input.coachGameId,
      session_type: input.sessionType,
      price_amount: input.priceAmount,
      price_currency: input.priceCurrency,
      duration_minutes: input.durationMinutes,
    })
    .select()
    .single();

  if (error) return { ok: false, error };
  return { ok: true, value: mapPricing(data) };
}

/** Whether the pricing entry belongs to the given player. */
export async function isOwnedPricing(
  supabase: AnySupabase,
  pricingId: string,
  playerId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("coach_pricing")
    .select("id, coach_games!inner(coach_id, coach_profiles!inner(player_id))")
    .eq("id", pricingId)
    .eq("coach_games.coach_profiles.player_id", playerId)
    .single();
  return !!data;
}

/** Maps the update body to columns; an empty object means nothing to update. */
export function pricingUpdates(input: PricingUpdate): Record<string, unknown> {
  const updates: Record<string, unknown> = {};
  if (input.priceAmount !== undefined) updates.price_amount = input.priceAmount;
  if (input.durationMinutes !== undefined) updates.duration_minutes = input.durationMinutes;
  if (input.isActive !== undefined) updates.is_active = input.isActive;
  return updates;
}

export async function updateCoachPricing(
  supabase: AnySupabase,
  pricingId: string,
  updates: Record<string, unknown>
): Promise<PricingResult<ReturnType<typeof mapPricing>>> {
  const { data, error } = await supabase
    .from("coach_pricing")
    .update(updates)
    .eq("id", pricingId)
    .select()
    .single();

  if (error) return { ok: false, error };
  return { ok: true, value: mapPricing(data) };
}

export async function deleteCoachPricing(
  supabase: AnySupabase,
  pricingId: string
): Promise<{ error: unknown }> {
  const { error } = await supabase.from("coach_pricing").delete().eq("id", pricingId);
  return { error };
}
