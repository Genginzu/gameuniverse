import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { logger } from "@/lib/logger";
import type { AdminGameQuery } from "@/lib/validations/game";
import { errorFailure, succeed, type AdminGameResult } from "@/lib/services/admin-games/result";

// Row shape of get_admin_games_listing() (slimmed in migration 20261227000007).
interface AdminGameFromRpc {
  id: string;
  slug: string;
  title: string;
  cover_image_url: string | null;
  release_date: string | null;
  created_at: string;
  updated_at: string;
}

// Map DB column names to the camelCase shape the frontend expects
function toListedGame(game: AdminGameFromRpc) {
  return {
    id: game.id,
    slug: game.slug,
    title: game.title,
    coverImage: game.cover_image_url,
    releaseDate: game.release_date,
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
  const { data: rpcResult, error } = await getSupabaseAdmin().rpc("get_admin_games_listing", {
    p_locale: locale,
    p_limit: limit,
    p_offset: offset,
    p_search: search?.trim() || undefined,
    p_sort_by: sort_by,
    p_sort_order: sort_order,
  });

  if (error) {
    logger.error("Error fetching admin games", { error });
    return errorFailure("Failed to fetch games");
  }

  const result = rpcResult as unknown as { games: AdminGameFromRpc[]; totalCount: number };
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
