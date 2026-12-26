import { NextResponse } from "next/server";
import { CoinService } from "@/lib/services/coinService";
import { defineRoute } from "@/lib/api/route";

export const GET = defineRoute({ auth: "required" }, async () => {
  try {
    const config = await CoinService.getRewardConfig();
    const activeRewards = config
      .filter((r) => r.enabled)
      .map(({ activityType, amount }) => ({ activityType, amount }));
    return NextResponse.json({ rewards: activeRewards });
  } catch {
    return NextResponse.json({ error: "Failed to fetch rewards" }, { status: 500 });
  }
});
