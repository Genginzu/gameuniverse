import { NextResponse } from "next/server";
import { CoinService } from "@/lib/services/coinService";
import { defineRoute } from "@/lib/api/route";

export const GET = defineRoute({ auth: "required" }, async ({ request, user }) => {
  const { searchParams } = request.nextUrl;
  const periodDays = Math.min(Math.max(parseInt(searchParams.get("days") || "7", 10) || 7, 1), 365);

  try {
    const stats = await CoinService.getPeriodStats(user.id, periodDays);
    return NextResponse.json(stats);
  } catch {
    return NextResponse.json({ error: "Failed to fetch wallet stats" }, { status: 500 });
  }
});
