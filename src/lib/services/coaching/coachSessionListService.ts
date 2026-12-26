/** Paginated coaching sessions of the current user, enriched with game and other-party info. */
import "server-only";

import { findCoachIdByPlayer } from "@/lib/services/coaching/coachIdentity";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

type PartyProfile = { username: string | null; avatarUrl: string | null };

export interface SessionListQuery {
  role: string;
  status: string | null;
  page: number;
  limit: number;
}

export type SessionListResult =
  | { ok: true; sessions: Array<Record<string, unknown>>; total: number }
  | { ok: false; error: unknown };

async function fetchGameMap(supabase: AnySupabase, gameIds: unknown[]) {
  const { data: games } = await supabase
    .from("games")
    .select("id, cover_image_url, game_translations(title, language_code)")
    .in("id", gameIds);

  return new Map<string, { title: string; coverImageUrl: string | null }>(
    (games || []).map((g: AnySupabase) => [
      g.id,
      {
        title: g.game_translations?.[0]?.title ?? "",
        coverImageUrl: g.cover_image_url,
      },
    ])
  );
}

async function fetchProfileMap(supabase: AnySupabase, ids: unknown[]) {
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .in("id", ids);

  return new Map<string, PartyProfile>(
    (profiles || []).map((p: AnySupabase) => [
      p.id,
      { username: p.username, avatarUrl: p.avatar_url },
    ])
  );
}

/** For the student view, the other party is the coach: resolve player_id, then the profile. */
async function fetchCoachProfileMap(supabase: AnySupabase, coachIds: unknown[]) {
  const coachProfileMap = new Map<string, PartyProfile>();
  const { data: coachProfiles } = await supabase
    .from("coach_profiles")
    .select("id, player_id")
    .in("id", coachIds);

  const playerIds = (coachProfiles || []).map((c: AnySupabase) => c.player_id);
  const coachIdToPlayerId = new Map<string, string>(
    (coachProfiles || []).map((c: AnySupabase) => [c.id, c.player_id])
  );

  if (playerIds.length > 0) {
    const playerProfileMap = await fetchProfileMap(supabase, playerIds);
    for (const [coachProfileId, playerId] of coachIdToPlayerId) {
      const profile = playerProfileMap.get(playerId);
      if (profile) coachProfileMap.set(coachProfileId, profile);
    }
  }
  return coachProfileMap;
}

function mapSession(
  s: AnySupabase,
  game: { title: string; coverImageUrl: string | null } | undefined,
  otherParty: PartyProfile | undefined
) {
  return {
    id: s.id,
    coachId: s.coach_id,
    studentId: s.student_id,
    gameId: s.game_id,
    pricingId: s.pricing_id,
    status: s.status,
    scheduledAt: s.scheduled_at,
    durationMinutes: s.duration_minutes,
    paymentAmount: s.payment_amount,
    paymentStatus: s.payment_status,
    createdAt: s.created_at,
    gameTitle: game?.title ?? null,
    gameCoverImage: game?.coverImageUrl ?? null,
    otherParty: otherParty ?? null,
    conversationId: s.conversation_id ?? null,
  };
}

export async function listUserSessions(
  supabase: AnySupabase,
  userId: string,
  { role, status, page, limit }: SessionListQuery
): Promise<SessionListResult> {
  const offset = (page - 1) * limit;
  let query = supabase.from("coaching_sessions").select("*", { count: "exact" });

  if (role === "coach") {
    const coachId = await findCoachIdByPlayer(supabase, userId);
    if (!coachId) return { ok: true, sessions: [], total: 0 };
    query = query.eq("coach_id", coachId);
  } else {
    query = query.eq("student_id", userId);
  }

  if (status) query = query.eq("status", status);

  query = query.order("created_at", { ascending: false }).range(offset, offset + limit - 1);

  const { data: sessions, error, count } = await query;

  if (error) return { ok: false, error };
  if (!sessions || sessions.length === 0) return { ok: true, sessions: [], total: 0 };

  const gameIds = [...new Set(sessions.map((s: AnySupabase) => s.game_id))];
  const otherPartyIds = [
    ...new Set(
      sessions.map((s: AnySupabase) => (role === "coach" ? s.student_id : null)).filter(Boolean)
    ),
  ];
  const coachIds =
    role === "student"
      ? [...new Set(sessions.map((s: AnySupabase) => s.coach_id).filter(Boolean))]
      : [];

  const gameMap = await fetchGameMap(supabase, gameIds);

  let profileMap = new Map<string, PartyProfile>();
  if (role === "coach" && otherPartyIds.length > 0) {
    profileMap = await fetchProfileMap(supabase, otherPartyIds);
  }

  let coachProfileMap = new Map<string, PartyProfile>();
  if (role === "student" && coachIds.length > 0) {
    coachProfileMap = await fetchCoachProfileMap(supabase, coachIds);
  }

  const enriched = sessions.map((s: AnySupabase) =>
    mapSession(
      s,
      gameMap.get(s.game_id),
      role === "coach" ? profileMap.get(s.student_id) : coachProfileMap.get(s.coach_id)
    )
  );

  return { ok: true, sessions: enriched, total: count ?? 0 };
}
