/** Price snapshots and stats of a game (`GET /api/games/[slug]/price-history`). */
import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { logger } from "@/lib/logger";
import { getDateRangeForPeriod } from "@/lib/services/priceHistoryService";
import type { PriceHistoryPeriod, PriceHistoryStats, PriceSnapshot } from "@/types/price-history";

import { resolveGameId } from "./lookupGame";

export const PRICE_HISTORY_PERIODS: PriceHistoryPeriod[] = ["1m", "3m", "6m", "1y", "all"];

const EMPTY_STATS: PriceHistoryStats = {
  min_price: 0,
  max_price: 0,
  avg_price: 0,
  currency: "EUR",
  total_snapshots: 0,
};

export type GamePriceHistoryResult =
  | { status: "found"; history: PriceSnapshot[]; stats: PriceHistoryStats }
  | { status: "not_found" }
  | { status: "error"; message: string };

export async function getGamePriceHistory(
  supabase: SupabaseClient<Database>,
  slug: string,
  filters: { period: PriceHistoryPeriod; store?: string; platform?: string }
): Promise<GamePriceHistoryResult> {
  const gameId = await resolveGameId(supabase, slug);
  if (!gameId) return { status: "not_found" };

  const { startDate, endDate } = getDateRangeForPeriod(filters.period);
  const { data: history, error: historyError } = await supabase.rpc("get_price_history", {
    game_uuid: gameId,
    start_date: startDate.toISOString(),
    end_date: endDate.toISOString(),
    store_filter: filters.store,
    platform_filter: filters.platform,
  });
  if (historyError) {
    logger.error("Error fetching price history", { error: historyError });
    return { status: "error", message: "Failed to fetch price history" };
  }

  const { data: statsData, error: statsError } = await supabase.rpc("get_price_history_stats", {
    game_uuid: gameId,
  });
  if (statsError) {
    logger.error("Error fetching price history stats", { error: statsError });
    return { status: "error", message: "Failed to fetch price history stats" };
  }

  return {
    status: "found",
    history: (history as PriceSnapshot[]) ?? [],
    stats: statsData?.[0] ?? EMPTY_STATS,
  };
}
