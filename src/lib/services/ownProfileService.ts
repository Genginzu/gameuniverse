/** The caller's own `profiles` row (`/api/profile`): read and whitelisted update. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";

type Client = SupabaseClient<Database>;
type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];

/** Fields a user may change on their own profile. */
const ALLOWED_FIELDS = ["username", "preferred_locale", "stats_private"];

/** Keeps the allowed fields of a PATCH body, without the updated_at timestamp. */
export function pickProfileUpdates(updates: Record<string, unknown>): Record<string, unknown> {
  return Object.keys(updates)
    .filter((key) => ALLOWED_FIELDS.includes(key))
    .reduce((obj: Record<string, unknown>, key) => {
      obj[key] = updates[key];
      return obj;
    }, {});
}

export async function getOwnProfile(supabase: Client, userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userId).single();
  if (error) {
    logger.error("Profile fetch error", { error });
    return null;
  }
  return data;
}

/** Writes already-picked fields plus `updated_at`; null on a database error. */
export async function updateOwnProfile(
  supabase: Client,
  userId: string,
  fields: Record<string, unknown>
): Promise<ProfileRow | null> {
  const payload: Record<string, unknown> = { ...fields, updated_at: new Date().toISOString() };
  const { data, error } = await supabase
    .from("profiles")
    .update(payload as Record<string, never>)
    .eq("id", userId)
    .select()
    .single();

  if (error) {
    logger.error("Profile update error", { error });
    return null;
  }
  return data;
}
