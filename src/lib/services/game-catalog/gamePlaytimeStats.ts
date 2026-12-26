/** Community playtime averages and contributors of a game (`/api/games/[slug]/playtime`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { computePlaytimeAverage } from "@/lib/services/player-playtime-utils";
import type { PlayerPlaytimeContributor, PlayerPlaytimeEntry } from "@/types/game";

type Client = SupabaseClient<Database>;

interface PlaytimeRow {
  user_id: string;
  play_time_hastily: unknown;
  play_time_normally: unknown;
  play_time_completely: unknown;
}

interface ProfileSummary {
  username: string | null;
  avatar_url: string | null;
}

/** A DB playtime value as a positive number, else null. */
export function parsePlaytime(val: unknown): number | null {
  const n = Number(val);
  return n > 0 ? n : null;
}

function hasAnyPlaytime(row: PlaytimeRow): boolean {
  return (
    Number(row.play_time_hastily) > 0 ||
    Number(row.play_time_normally) > 0 ||
    Number(row.play_time_completely) > 0
  );
}

function toEntry(row: PlaytimeRow): PlayerPlaytimeEntry {
  return {
    hastily: parsePlaytime(row.play_time_hastily),
    normally: parsePlaytime(row.play_time_normally),
    completely: parsePlaytime(row.play_time_completely),
  };
}

function averageOf(rows: PlaytimeRow[], pick: (row: PlaytimeRow) => unknown) {
  const values = rows.map((row) => Number(pick(row))).filter((v) => v > 0);
  return computePlaytimeAverage(values).average;
}

/** Profiles keyed by user id (read apart: the FK goes through auth.users, not profiles). */
async function fetchProfilesMap(supabase: Client, userIds: string[]) {
  const map = new Map<string, ProfileSummary>();
  if (userIds.length === 0) return map;

  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, avatar_url")
    .in("id", userIds);
  if (error || !data) return map;

  for (const row of data) {
    map.set(row.id, { username: row.username ?? null, avatar_url: row.avatar_url ?? null });
  }
  return map;
}

export async function fetchPlaytimeStats(supabase: Client, gameId: string, userId: string | null) {
  const { data: entries, error } = await supabase
    .from("user_library")
    .select("user_id, play_time_hastily, play_time_normally, play_time_completely")
    .eq("game_id", gameId);
  if (error) throw new Error("Failed to fetch playtime stats");

  const activeRows = ((entries ?? []) as PlaytimeRow[]).filter(hasAnyPlaytime);
  const profilesMap = await fetchProfilesMap(
    supabase,
    activeRows.map((r) => r.user_id)
  );

  const averages: PlayerPlaytimeEntry = {
    hastily: averageOf(activeRows, (row) => row.play_time_hastily),
    normally: averageOf(activeRows, (row) => row.play_time_normally),
    completely: averageOf(activeRows, (row) => row.play_time_completely),
  };

  const contributors: PlayerPlaytimeContributor[] = activeRows.map((row) => {
    const profile = profilesMap.get(row.user_id);
    return {
      userId: row.user_id,
      username: profile?.username ?? null,
      avatarUrl: profile?.avatar_url ?? null,
      playtime: toEntry(row),
    };
  });

  const userRow = userId ? activeRows.find((e) => e.user_id === userId) : undefined;

  return {
    averages,
    count: activeRows.length,
    userPlaytime: userRow ? toEntry(userRow) : null,
    contributors,
  };
}
