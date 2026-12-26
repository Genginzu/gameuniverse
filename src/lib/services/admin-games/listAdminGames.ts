import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { logger } from "@/lib/logger";
import type { AdminGameQuery } from "@/lib/validations/game";
import { errorFailure, succeed, type AdminGameResult } from "@/lib/services/admin-games/result";

interface AdminGameCompanyLink {
  id: string;
  company_id: string;
  name: string;
  slug: string;
  is_primary: boolean;
}

// Type for the RPC result rows from get_admin_games_listing()
interface AdminGameFromRpc {
  id: string;
  slug: string;
  cover_image_url?: string;
  background_image_url?: string;
  background_color?: string;
  release_date?: string;
  metascore?: number;
  system_requirements?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  title: string;
  description?: string;
  translations: Array<{
    id: string;
    title: string;
    description?: string;
    language_code: string;
  }>;
  genres: Array<{ id: string; slug: string; name: string }>;
  companies: {
    developers: AdminGameCompanyLink[];
    publishers: AdminGameCompanyLink[];
  };
  mediaCount: {
    screenshots: number;
    artwork: number;
    videos: number;
    prices: number;
  };
}

// Map DB column names to the camelCase shape the frontend expects
function toListedGame(game: AdminGameFromRpc) {
  return {
    id: game.id,
    slug: game.slug,
    title: game.title,
    description: game.description,
    coverImage: game.cover_image_url,
    backgroundImage: game.background_image_url,
    backgroundColor: game.background_color,
    releaseDate: game.release_date,
    metascore: game.metascore,
    systemRequirements: game.system_requirements,
    genres: game.genres,
    companies: game.companies,
    mediaCount: game.mediaCount,
    translations: game.translations,
    createdAt: game.created_at,
    updatedAt: game.updated_at,
  };
}

/** Paginated admin games listing with the applied filters echoed back. */
export async function listAdminGames(query: AdminGameQuery): Promise<AdminGameResult<object>> {
  const { page, limit, search, genre, company, sort_by, sort_order, locale } = query;

  const offset = (page - 1) * limit;

  // Single optimised RPC call — search, count, sort, paginate all happen
  // server-side in get_admin_games_listing() to avoid PostgREST join timeouts.
  // The RPC is service_role only (migration 20261018000013): call it with the
  // admin client now that the admin check has passed.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: rpcResult, error } = await (getSupabaseAdmin() as any).rpc(
    "get_admin_games_listing",
    {
      p_locale: locale,
      p_limit: limit,
      p_offset: offset,
      p_search: search?.trim() || null,
      p_sort_by: sort_by,
      p_sort_order: sort_order,
    }
  );

  if (error) {
    logger.error("Error fetching admin games", { error });
    return errorFailure("Failed to fetch games");
  }

  const result = rpcResult as { games: AdminGameFromRpc[]; totalCount: number };
  const totalCount = result.totalCount ?? 0;
  const totalPages = Math.ceil(totalCount / limit);

  return succeed({
    games: (result.games ?? []).map(toListedGame),
    pagination: {
      currentPage: page,
      totalPages,
      totalCount: totalCount || 0,
      limit,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
    filters: {
      search,
      genre,
      company,
      sort_by,
      sort_order,
      locale,
    },
  });
}
