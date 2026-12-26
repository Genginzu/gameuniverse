/** Admin list of player coin wallets (`GET /api/admin/coins/wallets`). */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { untypedTable } from "@/lib/utils/untypedTable";

export interface AdminWalletQuery {
  search: string;
  page: number;
  limit: number;
}

/** Wallets by balance, highest first, optionally filtered by username; null when the query fails. */
export async function listAdminWallets(
  supabase: SupabaseClient,
  { search, page, limit }: AdminWalletQuery
) {
  const offset = (page - 1) * limit;
  let query = untypedTable(supabase, "player_wallets").select(
    "player_id, balance, total_earned, total_spent, profiles!inner(username, avatar_url)",
    { count: "exact" }
  );
  if (search) query = query.ilike("profiles.username", `%${search}%`);

  const { data, count, error } = await query
    .order("balance", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) return null;

  const wallets = ((data ?? []) as Record<string, unknown>[]).map((row) => {
    const profile = row.profiles as Record<string, unknown> | null;
    return {
      playerId: row.player_id,
      balance: row.balance,
      totalEarned: row.total_earned,
      totalSpent: row.total_spent,
      username: profile?.username ?? null,
      avatarUrl: profile?.avatar_url ?? null,
    };
  });
  return { wallets, total: count ?? 0 };
}
