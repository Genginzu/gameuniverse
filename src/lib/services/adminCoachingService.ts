/**
 * Admin moderation of coaches (`/api/admin/coaching`). coach_profiles has no
 * admin RLS policy, so callers pass the service-role client (issue #385).
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logger";
import { fetchUserEmails } from "@/lib/services/userEmailsServerService";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type S = any;

const COACH_COLUMNS =
  "id, player_id, bio, is_active, is_verified, is_suspended, average_rating, total_reviews, total_sessions, stripe_onboarding_complete, created_at, profiles!coach_profiles_player_id_fkey(username, avatar_url)";

export const COACH_PAGE_SIZE = 20;

function toAdminCoach(c: S, email: string | null) {
  return {
    id: c.id,
    playerId: c.player_id,
    bio: c.bio,
    isActive: c.is_active,
    isVerified: c.is_verified,
    isSuspended: c.is_suspended,
    averageRating: c.average_rating,
    totalReviews: c.total_reviews,
    totalSessions: c.total_sessions,
    stripeComplete: c.stripe_onboarding_complete,
    createdAt: c.created_at,
    username: c.profiles?.username,
    avatarUrl: c.profiles?.avatar_url,
    email,
  };
}

/** Coaches filtered by `status` (active, suspended, else all); null when the query fails. */
export async function listAdminCoaches(
  supabase: SupabaseClient,
  status: string | null,
  page: number
) {
  const offset = (page - 1) * COACH_PAGE_SIZE;
  let query = (supabase as S).from("coach_profiles").select(COACH_COLUMNS, { count: "exact" });
  if (status === "suspended") query = query.eq("is_suspended", true);
  else if (status === "active") query = query.eq("is_active", true).eq("is_suspended", false);

  const { data, count, error } = await query
    .order("created_at", { ascending: false })
    .range(offset, offset + COACH_PAGE_SIZE - 1);
  if (error) {
    logger.error("Error fetching coaches", { error });
    return null;
  }

  const rows = data || [];
  const coachEmails = await fetchUserEmails(rows.map((c: S) => c.player_id));
  return {
    coaches: rows.map((c: S) => toAdminCoach(c, coachEmails.get(c.player_id) ?? null)),
    total: count || 0,
  };
}

/** Column updates for a moderation action; null for an unknown action. */
export function coachActionUpdates(
  action: unknown,
  reason: unknown
): Record<string, unknown> | null {
  switch (action) {
    case "verify":
      return { is_verified: true, verified_at: new Date().toISOString() };
    case "unverify":
      return { is_verified: false, verified_at: null };
    case "suspend":
      return {
        is_suspended: true,
        is_active: false,
        suspended_at: new Date().toISOString(),
        suspended_reason: reason || null,
      };
    case "unsuspend":
      return { is_suspended: false, suspended_at: null, suspended_reason: null };
    default:
      return null;
  }
}

export type CoachUpdateResult = "updated" | "not_found" | "failed";

export async function updateAdminCoach(
  supabase: SupabaseClient,
  id: string,
  updates: Record<string, unknown>
): Promise<CoachUpdateResult> {
  const { data: updatedRows, error } = await (supabase as S)
    .from("coach_profiles")
    .update(updates)
    .eq("id", id)
    .select("id");
  if (error) {
    logger.error("Error updating coach", { error });
    return "failed";
  }
  return updatedRows?.length ? "updated" : "not_found";
}
