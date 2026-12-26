/** Public coach directory: filtered, paginated listing plus featured sections. */
import "server-only";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnySupabase = any;

const FEATURED_LIMIT = 6;

interface CoachRow {
  id: string;
  bio: string | null;
  average_rating: number;
  total_reviews: number;
  total_sessions: number;
  is_verified: boolean;
  created_at: string;
  profiles: { username: string | null; avatar_url: string | null };
  coach_games: Array<{
    games: {
      slug: string;
      cover_image_url: string | null;
      game_translations: Array<{ title: string; language_code: string }>;
    };
    coach_pricing: Array<{ price_amount: number; is_active: boolean }>;
  }>;
}

export interface CoachListingFilters {
  search: string;
  gameSlug: string;
  minRating: string | null;
  maxPrice: string | null;
  sortKey: string;
  locale: string;
  page: number;
  limit: number;
}

export type CoachListingResult =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; error: unknown };

function mapCoach(row: CoachRow, locale: string) {
  const allPrices =
    row.coach_games?.flatMap(
      (cg) => cg.coach_pricing?.filter((p) => p.is_active).map((p) => Number(p.price_amount)) ?? []
    ) ?? [];
  const minPrice = allPrices.length > 0 ? Math.min(...allPrices) : null;

  return {
    id: row.id,
    username: row.profiles?.username ?? null,
    displayName: row.profiles?.username ?? null,
    avatarUrl: row.profiles?.avatar_url ?? null,
    bio: row.bio,
    averageRating: Number(row.average_rating),
    totalReviews: row.total_reviews,
    totalSessions: row.total_sessions,
    isVerified: row.is_verified,
    games: (row.coach_games ?? []).map((cg) => {
      const g = cg.games;
      const tr =
        g.game_translations?.find((t) => t.language_code === locale) ?? g.game_translations?.[0];
      return { title: tr?.title ?? "", slug: g.slug, coverImage: g.cover_image_url };
    }),
    minPrice,
  };
}

const SELECT_FIELDS = `
  id, bio, average_rating, total_reviews, total_sessions,
  is_verified, created_at,
  profiles!coach_profiles_player_id_fkey(username, avatar_url),
  coach_games(
    games(slug, cover_image_url, game_translations(title, language_code)),
    coach_pricing(price_amount, is_active)
  )
`;

function emptyListing(page: number): CoachListingResult {
  return {
    ok: true,
    body: {
      coaches: [],
      pagination: { currentPage: page, totalPages: 0, totalCount: 0, hasNextPage: false },
    },
  };
}

async function resolveSearchPlayerIds(supabase: AnySupabase, search: string) {
  const { data: matchingProfiles } = await supabase
    .from("profiles")
    .select("id")
    .ilike("username", `%${search}%`);
  return (matchingProfiles?.map((p: { id: string }) => p.id) ?? []) as string[];
}

async function resolveGameCoachIds(supabase: AnySupabase, gameSlug: string) {
  const { data: gameRow } = await supabase.from("games").select("id").eq("slug", gameSlug).single();
  if (!gameRow) return null;
  const { data: coachGames } = await supabase
    .from("coach_games")
    .select("coach_id")
    .eq("game_id", gameRow.id)
    .eq("is_active", true);
  return (coachGames?.map((cg: AnySupabase) => cg.coach_id) ?? []) as string[];
}

async function fetchFeatured(supabase: AnySupabase, locale: string) {
  const [topRated, newest, popular] = await Promise.all([
    supabase
      .from("coach_profiles")
      .select(SELECT_FIELDS)
      .eq("is_active", true)
      .order("average_rating", { ascending: false })
      .limit(FEATURED_LIMIT),
    supabase
      .from("coach_profiles")
      .select(SELECT_FIELDS)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(FEATURED_LIMIT),
    supabase
      .from("coach_profiles")
      .select(SELECT_FIELDS)
      .eq("is_active", true)
      .order("total_sessions", { ascending: false })
      .limit(FEATURED_LIMIT),
  ]);

  return {
    topRated: ((topRated.data ?? []) as unknown as CoachRow[]).map((r) => mapCoach(r, locale)),
    newest: ((newest.data ?? []) as unknown as CoachRow[]).map((r) => mapCoach(r, locale)),
    popular: ((popular.data ?? []) as unknown as CoachRow[]).map((r) => mapCoach(r, locale)),
  };
}

export async function listCoaches(
  supabase: AnySupabase,
  filters: CoachListingFilters
): Promise<CoachListingResult> {
  const { search, gameSlug, minRating, maxPrice, sortKey, locale, page, limit } = filters;
  const offset = (page - 1) * limit;

  let searchPlayerIds: string[] | null = null;
  if (search) {
    searchPlayerIds = await resolveSearchPlayerIds(supabase, search);
    if (searchPlayerIds.length === 0) return emptyListing(page);
  }

  let gameCoachIds: string[] | null = null;
  if (gameSlug) {
    gameCoachIds = await resolveGameCoachIds(supabase, gameSlug);
    if (!gameCoachIds || gameCoachIds.length === 0) return emptyListing(page);
  }

  function applyFilters(q: AnySupabase) {
    q = q.eq("is_active", true);
    if (searchPlayerIds) q = q.in("player_id", searchPlayerIds);
    if (gameCoachIds) q = q.in("id", gameCoachIds);
    if (minRating) q = q.gte("average_rating", Number(minRating));
    return q;
  }

  const { count: totalCount } = await applyFilters(
    supabase.from("coach_profiles").select("id", { count: "exact", head: true })
  );
  const total = totalCount ?? 0;
  const totalPages = Math.ceil(total / limit);

  const sortMap: Record<string, { col: string; asc: boolean }> = {
    rating: { col: "average_rating", asc: false },
    sessions: { col: "total_sessions", asc: false },
    price: { col: "average_rating", asc: false },
  };
  const sort = sortMap[sortKey] ?? sortMap.rating;

  const { data, error } = await applyFilters(supabase.from("coach_profiles").select(SELECT_FIELDS))
    .order(sort.col, { ascending: sort.asc })
    .range(offset, offset + limit - 1);

  if (error) return { ok: false, error };

  let coaches = ((data ?? []) as unknown as CoachRow[]).map((r) => mapCoach(r, locale));

  if (maxPrice) {
    const max = Number(maxPrice);
    coaches = coaches.filter((c) => c.minPrice !== null && c.minPrice <= max);
  }
  if (sortKey === "price") {
    coaches.sort((a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity));
  }

  const body: Record<string, unknown> = {
    coaches,
    pagination: {
      currentPage: page,
      totalPages,
      totalCount: total,
      hasNextPage: page < totalPages,
    },
  };

  if (page === 1) body.featured = await fetchFeatured(supabase, locale);

  return { ok: true, body };
}
