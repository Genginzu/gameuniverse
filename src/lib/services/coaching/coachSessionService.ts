/** Coaching session booking and detail access for the coach or the student. */
import "server-only";

import type { CreateCoachingSessionInput } from "@/lib/validations/coaching-session";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

export type BookSessionOutcome =
  | { ok: true; session: AnySupabase }
  | { ok: false; reason: "coach_not_found" | "coach_inactive" | "own_coaching" | "invalid_pricing" }
  | { ok: false; reason: "insert_failed"; error: unknown };

export type SessionDetailOutcome =
  | { ok: true; session: AnySupabase; role: "coach" | "student" }
  | { ok: false; reason: "not_found" | "forbidden" };

/** Inserts a pending session; the DB trigger rejects a pricing that is not the coach's. */
export async function bookCoachingSession(
  supabase: AnySupabase,
  studentId: string,
  input: CreateCoachingSessionInput
): Promise<BookSessionOutcome> {
  const { coachId, gameId, pricingId, scheduledAt } = input;

  const { data: coach } = await supabase
    .from("coach_profiles")
    .select("id, is_active, player_id")
    .eq("id", coachId)
    .single();

  if (!coach) return { ok: false, reason: "coach_not_found" };
  if (!coach.is_active) return { ok: false, reason: "coach_inactive" };
  if (coach.player_id === studentId) return { ok: false, reason: "own_coaching" };

  const { data, error } = await supabase
    .from("coaching_sessions")
    .insert({
      coach_id: coachId,
      student_id: studentId,
      game_id: gameId,
      pricing_id: pricingId,
      scheduled_at: scheduledAt,
    })
    .select()
    .single();

  if (error) {
    if (error.code === "42501" || error.code === "22023") {
      return { ok: false, reason: "invalid_pricing" };
    }
    return { ok: false, reason: "insert_failed", error };
  }
  return { ok: true, session: data };
}

/** Check if user is the coach (via coach_profiles) or the student. */
async function getUserRole(
  supabase: AnySupabase,
  session: AnySupabase,
  userId: string
): Promise<"coach" | "student" | null> {
  if (session.student_id === userId) return "student";
  const { data } = await supabase
    .from("coach_profiles")
    .select("player_id")
    .eq("id", session.coach_id)
    .single();
  return data?.player_id === userId ? "coach" : null;
}

export async function getSessionForParticipant(
  supabase: AnySupabase,
  sessionId: string,
  userId: string
): Promise<SessionDetailOutcome> {
  const { data: session, error } = await supabase
    .from("coaching_sessions")
    .select("*")
    .eq("id", sessionId)
    .single();

  if (error || !session) return { ok: false, reason: "not_found" };

  const role = await getUserRole(supabase, session, userId);
  if (!role) return { ok: false, reason: "forbidden" };

  return { ok: true, session, role };
}
