/** Resolves the coach profile owned by a player. */
import "server-only";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

/** coach_profiles.id of the given player, or null when the player is not a coach. */
export async function findCoachIdByPlayer(
  supabase: AnySupabase,
  playerId: string
): Promise<string | null> {
  const { data } = await supabase
    .from("coach_profiles")
    .select("id")
    .eq("player_id", playerId)
    .single();
  return data?.id ?? null;
}
