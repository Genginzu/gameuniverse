/** Platforms to suggest linking, from the connections of the caller's linked Discord account. */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import {
  buildSuggestionsFromDiscord,
  type DiscordConnection,
} from "@/lib/services/discordConnections";
import type { GamingPlatform } from "@/types/linked-platforms";

/** Throws the database error when the linked platforms cannot be read. */
export async function getLinkedPlatformSuggestions(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<ReturnType<typeof buildSuggestionsFromDiscord>> {
  const { data, error } = await supabase
    .from("player_linked_platforms")
    .select("platform, platform_metadata")
    .eq("player_id", userId);

  if (error) throw error;

  const linked = new Set<GamingPlatform>((data ?? []).map((row) => row.platform as GamingPlatform));
  const discordRow = (data ?? []).find((row) => row.platform === "discord");
  const metadata = discordRow?.platform_metadata as
    | { connections?: DiscordConnection[] }
    | null
    | undefined;

  return buildSuggestionsFromDiscord(metadata?.connections ?? [], linked);
}
