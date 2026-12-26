import "server-only";
import type {
  GlobalSearchCoachItem,
  GlobalSearchProPlayerItem,
  GlobalSearchTeamItem,
} from "@/types/global-search";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

interface TeamRow {
  id: string;
  pandascore_id: number | null;
  name: string;
  slug: string;
  acronym: string | null;
  image_url: string | null;
  location: string | null;
  game: string | null;
}

interface ProPlayerRow {
  id: string;
  pandascore_id: number | null;
  name: string;
  slug: string;
  first_name: string | null;
  last_name: string | null;
  nationality: string | null;
  image_url: string | null;
  role: string | null;
  game: string | null;
  esport_teams: { name: string | null } | { name: string | null }[] | null;
}

type CoachProfile = { username: string | null; avatar_url: string | null };

interface CoachRow {
  id: string;
  is_verified: boolean;
  average_rating: number | string | null;
  total_reviews: number | null;
  profiles: CoachProfile | CoachProfile[] | null;
}

/** Supabase returns a joined relation as an object or an array depending on the FK direction. */
function firstRelation<T>(relation: T | T[] | null): T | null | undefined {
  return Array.isArray(relation) ? relation[0] : relation;
}

function isPresent<T>(item: T | null): item is T {
  return item !== null;
}

/** Teams without a pandascore_id can't link to /esport/teams/[id]. */
function mapTeam(row: TeamRow): GlobalSearchTeamItem | null {
  if (row.pandascore_id === null) return null;
  return {
    id: row.pandascore_id,
    name: row.name,
    slug: row.slug,
    acronym: row.acronym ?? undefined,
    imageUrl: row.image_url ?? undefined,
    location: row.location ?? undefined,
    game: row.game ?? undefined,
  };
}

/** Players without a pandascore_id can't link to /esport/players/[id]. */
function mapProPlayer(row: ProPlayerRow): GlobalSearchProPlayerItem | null {
  if (row.pandascore_id === null) return null;
  return {
    id: row.pandascore_id,
    name: row.name,
    slug: row.slug,
    firstName: row.first_name ?? undefined,
    lastName: row.last_name ?? undefined,
    nationality: row.nationality ?? undefined,
    imageUrl: row.image_url ?? undefined,
    role: row.role ?? undefined,
    game: row.game ?? undefined,
    teamName: firstRelation(row.esport_teams)?.name ?? undefined,
  };
}

/** A coach without a username can't be linked to /coaching/[username]. */
function mapCoach(row: CoachRow): GlobalSearchCoachItem | null {
  const profile = firstRelation(row.profiles);
  if (!profile?.username) return null;
  return {
    id: row.id,
    username: profile.username,
    avatarUrl: profile.avatar_url ?? undefined,
    averageRating: row.average_rating !== null ? Number(row.average_rating) : 0,
    totalReviews: row.total_reviews ?? 0,
    isVerified: row.is_verified,
  };
}

export async function searchEsportTeams(
  query: string,
  limit: number
): Promise<GlobalSearchTeamItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const { data, error } = await getSupabaseAdmin()
    .from("esport_teams")
    .select("id, pandascore_id, name, slug, acronym, image_url, location, game")
    .ilike("name", `%${trimmed}%`)
    .order("name", { ascending: true })
    .limit(Math.max(1, limit));

  if (error) throw error;
  return ((data as TeamRow[] | null) ?? []).map(mapTeam).filter(isPresent);
}

/** Pro players by name, with their current team's name. */
export async function searchEsportProPlayers(
  query: string,
  limit: number
): Promise<GlobalSearchProPlayerItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const { data, error } = await getSupabaseAdmin()
    .from("esport_players")
    .select(
      "id, pandascore_id, name, slug, first_name, last_name, nationality, image_url, role, game, esport_teams(name)"
    )
    .ilike("name", `%${trimmed}%`)
    .order("name", { ascending: true })
    .limit(Math.max(1, limit));

  if (error) throw error;
  return ((data as ProPlayerRow[] | null) ?? []).map(mapProPlayer).filter(isPresent);
}

/**
 * Active coaches whose public username matches: resolve matching profile ids
 * first, then the active coach_profiles among them.
 */
export async function searchCoaches(
  query: string,
  limit: number
): Promise<GlobalSearchCoachItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const supabase = getSupabaseAdmin();

  const { data: profileMatches, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", `%${trimmed}%`)
    .limit(Math.max(1, limit) * 4); // extra rows compensate for the is_active filter

  if (profileError) throw profileError;
  const playerIds = ((profileMatches as { id: string }[] | null) ?? []).map((p) => p.id);
  if (playerIds.length === 0) return [];

  const { data, error } = await supabase
    .from("coach_profiles")
    .select(
      "id, is_verified, average_rating, total_reviews, profiles!coach_profiles_player_id_fkey(username, avatar_url)"
    )
    .eq("is_active", true)
    .in("player_id", playerIds)
    .order("average_rating", { ascending: false, nullsFirst: false })
    .limit(Math.max(1, limit));

  if (error) throw error;
  return ((data as CoachRow[] | null) ?? []).map(mapCoach).filter(isPresent);
}
