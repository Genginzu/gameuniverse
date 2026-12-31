import "server-only";
import type { UpdateGameInput } from "@/lib/validations/game";
import type { AdminGamesClient } from "@/lib/services/admin-games/result";

type PriceInput = NonNullable<UpdateGameInput["prices"]>[number];

const priceKey = (p: { store_id: string; platform: string; currency: string }) =>
  `${p.store_id}|${p.platform}|${p.currency}`;

/**
 * The admin save replaces every price row: a price the admin did not change
 * keeps its `last_updated`, a new or changed price is stamped now.
 */
export async function withPriceTimestamps(
  supabase: AdminGamesClient,
  gameId: string,
  prices: PriceInput[]
): Promise<Array<PriceInput & { last_updated: string }>> {
  const { data: existing } = await supabase
    .from("game_prices")
    .select("store_id, platform, currency, price, last_updated")
    .eq("game_id", gameId);
  const previous = new Map((existing ?? []).map((row) => [priceKey(row), row]));
  const now = new Date().toISOString();

  return prices.map((price) => {
    const before = previous.get(priceKey(price));
    const unchanged = before && Number(before.price) === price.price && before.last_updated;
    return { ...price, last_updated: unchanged ? (before.last_updated as string) : now };
  });
}
