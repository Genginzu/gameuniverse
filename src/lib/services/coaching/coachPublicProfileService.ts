/** Public coach pages: profile with games and pricing, and bookable slots of a day. */
import "server-only";

import { untypedTable } from "@/lib/utils/untypedTable";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

export type PublicCoachProfileResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; reason: "player_not_found" | "coach_not_found" };

export type CoachSlotsResult =
  | { ok: true; slots: Array<Record<string, unknown>> }
  | { ok: false; reason: "coach_not_found" }
  | { ok: false; reason: "query_failed"; error: unknown };

async function enrichCoachGame(supabase: AnySupabase, cg: Record<string, unknown>) {
  const { data: game } = await supabase
    .from("games")
    .select("slug, cover_image_url, game_translations(title)")
    .eq("id", cg.game_id as string)
    .single();

  const { data: pricing } = await untypedTable(supabase, "coach_pricing")
    .select("id, session_type, price_amount, price_currency, duration_minutes, is_active")
    .eq("coach_game_id", cg.id as string)
    .eq("is_active", true);

  const translations = game?.game_translations as Array<{ title: string }> | null;

  return {
    id: cg.id,
    gameId: cg.game_id,
    title: translations?.[0]?.title ?? null,
    slug: game?.slug ?? null,
    coverImageUrl: game?.cover_image_url ?? null,
    rankLevel: cg.rank_level,
    hoursExperience: cg.hours_experience,
    specialties: cg.specialties,
    pricing: (pricing ?? []).map((p: Record<string, unknown>) => ({
      id: p.id,
      sessionType: p.session_type,
      priceAmount: p.price_amount,
      priceCurrency: p.price_currency,
      durationMinutes: p.duration_minutes,
    })),
  };
}

/** Joins profiles → coach_profiles → coach_games (with game info) → coach_pricing. */
export async function getPublicCoachProfile(
  supabase: AnySupabase,
  username: string
): Promise<PublicCoachProfileResult> {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .eq("username", username)
    .single();

  if (profileError || !profile) return { ok: false, reason: "player_not_found" };

  const { data: coach, error: coachError } = await untypedTable(supabase, "coach_profiles")
    .select(
      "id, bio, experience, languages, is_verified, average_rating, total_reviews, total_sessions"
    )
    .eq("player_id", profile.id)
    .eq("is_active", true)
    .single();

  if (coachError || !coach) return { ok: false, reason: "coach_not_found" };

  const { data: coachGames } = await untypedTable(supabase, "coach_games")
    .select("id, game_id, rank_level, hours_experience, specialties, is_active")
    .eq("coach_id", coach.id)
    .eq("is_active", true);

  const games = await Promise.all(
    (coachGames ?? []).map((cg: Record<string, unknown>) => enrichCoachGame(supabase, cg))
  );

  return {
    ok: true,
    body: {
      player: {
        username: profile.username,
        avatarUrl: profile.avatar_url,
      },
      coach: {
        id: coach.id,
        bio: coach.bio,
        experience: coach.experience,
        languages: coach.languages,
        averageRating: coach.average_rating,
        totalReviews: coach.total_reviews,
        totalSessions: coach.total_sessions,
        isVerified: coach.is_verified,
      },
      games,
    },
  };
}

/** Active availabilities of a coach (by username) for one day of the week. */
export async function getCoachSlots(
  supabase: AnySupabase,
  username: string,
  dayOfWeek: number
): Promise<CoachSlotsResult> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, coach_profiles(id)")
    .eq("username", username)
    .single();

  if (!profile?.coach_profiles?.[0]) return { ok: false, reason: "coach_not_found" };

  const coachId = profile.coach_profiles[0].id;

  const { data, error } = await supabase
    .from("coach_availabilities")
    .select("*")
    .eq("coach_id", coachId)
    .eq("day_of_week", dayOfWeek)
    .eq("is_active", true)
    .order("start_time");

  if (error) return { ok: false, reason: "query_failed", error };

  const slots = (data || []).map((row: AnySupabase) => ({
    id: row.id,
    dayOfWeek: row.day_of_week,
    startTime: row.start_time,
    endTime: row.end_time,
    timezone: row.timezone,
    isRecurring: row.is_recurring,
    specificDate: row.specific_date,
  }));

  return { ok: true, slots };
}
