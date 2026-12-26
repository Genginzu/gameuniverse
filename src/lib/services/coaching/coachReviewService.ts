/** Coaching reviews: public listing, student review of a completed session, coach response. */
import "server-only";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type S = any;

export type ReviewQueryResult<T> = { ok: true; value: T } | { ok: false; error: unknown };

export type CreateReviewOutcome =
  | { ok: true; review: Record<string, unknown> }
  | { ok: false; reason: "session_not_found" | "forbidden" | "not_completed" | "already_reviewed" }
  | { ok: false; reason: "insert_failed"; error: unknown };

export type RespondOutcome =
  | { ok: true }
  | { ok: false; reason: "review_not_found" }
  | { ok: false; reason: "forbidden" }
  | { ok: false; reason: "update_failed"; error: unknown };

export async function listCoachReviews(
  supabase: S,
  coachId: string
): Promise<ReviewQueryResult<Array<Record<string, unknown>>>> {
  const { data, error } = await supabase
    .from("coaching_reviews")
    .select(
      "id, rating, comment, coach_response, coach_responded_at, created_at, student_id, profiles!coaching_reviews_student_id_fkey(username, avatar_url)"
    )
    .eq("coach_id", coachId)
    .order("created_at", { ascending: false });

  if (error) return { ok: false, error };

  const reviews = (data || []).map((r: S) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    coachResponse: r.coach_response,
    coachRespondedAt: r.coach_responded_at,
    createdAt: r.created_at,
    student: {
      username: r.profiles?.username ?? null,
      avatarUrl: r.profiles?.avatar_url ?? null,
    },
  }));
  return { ok: true, value: reviews };
}

/** Creates the review only for a completed session owned by the student, once per session. */
export async function createSessionReview(
  supabase: S,
  studentId: string,
  input: { sessionId: unknown; rating: unknown; comment: unknown }
): Promise<CreateReviewOutcome> {
  const { sessionId, rating, comment } = input;

  const { data: session } = await supabase
    .from("coaching_sessions")
    .select("id, coach_id, student_id, status")
    .eq("id", sessionId)
    .single();

  if (!session) return { ok: false, reason: "session_not_found" };
  if (session.student_id !== studentId) return { ok: false, reason: "forbidden" };
  if (session.status !== "completed") return { ok: false, reason: "not_completed" };

  const { data: existing } = await supabase
    .from("coaching_reviews")
    .select("id")
    .eq("session_id", sessionId)
    .single();
  if (existing) return { ok: false, reason: "already_reviewed" };

  const { data: review, error } = await supabase
    .from("coaching_reviews")
    .insert({
      session_id: sessionId,
      coach_id: session.coach_id,
      student_id: studentId,
      rating,
      comment: comment || null,
    })
    .select("id, rating, comment, created_at")
    .single();

  if (error) return { ok: false, reason: "insert_failed", error };
  return { ok: true, review };
}

/** Writes only coach_response / coach_responded_at, after checking the caller owns the coach. */
export async function respondToReview(
  supabase: S,
  playerId: string,
  reviewId: string,
  response: unknown
): Promise<RespondOutcome> {
  const { data: review } = await supabase
    .from("coaching_reviews")
    .select("id, coach_id")
    .eq("id", reviewId)
    .single();
  if (!review) return { ok: false, reason: "review_not_found" };

  const { data: coach } = await supabase
    .from("coach_profiles")
    .select("id")
    .eq("id", review.coach_id)
    .eq("player_id", playerId)
    .single();
  if (!coach) return { ok: false, reason: "forbidden" };

  const { error } = await supabase
    .from("coaching_reviews")
    .update({ coach_response: response, coach_responded_at: new Date().toISOString() })
    .eq("id", reviewId);

  if (error) return { ok: false, reason: "update_failed", error };
  return { ok: true };
}
