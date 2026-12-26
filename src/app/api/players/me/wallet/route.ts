import { NextResponse } from "next/server";
import { CoinService } from "@/lib/services/coinService";
import { defineRoute } from "@/lib/api/route";

export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  try {
    const wallet = await CoinService.getWallet(user.id);
    return NextResponse.json({ wallet });
  } catch {
    return NextResponse.json({ error: "Failed to fetch wallet" }, { status: 500 });
  }
});
