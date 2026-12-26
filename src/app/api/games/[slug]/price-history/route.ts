import { NextResponse } from "next/server";

import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import {
  PRICE_HISTORY_PERIODS,
  getGamePriceHistory,
  type GamePriceHistoryResult,
} from "@/lib/services/game-catalog/gamePriceHistory";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import type { PriceHistoryPeriod } from "@/types/price-history";

export const GET = defineRoute({ auth: "optional" }, async ({ request, params }) => {
  const { searchParams } = new URL(request.url);
  const period = searchParams.get("period") || "1y";
  if (!PRICE_HISTORY_PERIODS.includes(period as PriceHistoryPeriod)) {
    throw validationError(
      undefined,
      `Invalid period. Must be one of: ${PRICE_HISTORY_PERIODS.join(", ")}`
    );
  }

  let result: GamePriceHistoryResult;
  try {
    const supabase = await createRouteHandlerClient();
    result = await getGamePriceHistory(supabase, params.slug, {
      period: period as PriceHistoryPeriod,
      store: searchParams.get("store") || undefined,
      platform: searchParams.get("platform") || undefined,
    });
  } catch (error) {
    logger.error("Error in price history API", { error });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }

  if (result.status === "not_found") throw notFound("Game not found");
  if (result.status === "error") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ history: result.history, stats: result.stats });
});
