import { NextResponse } from "next/server";
import { defineRoute } from "@/lib/api/route";
import { listAdminWallets } from "@/lib/services/adminCoinWalletsService";
import { createRouteHandlerClient } from "@/lib/supabase-server";

export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = request.nextUrl;
  const search = searchParams.get("search") || "";
  const page = parseInt(searchParams.get("page") || "1", 10);
  const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10), 100);

  const supabase = await createRouteHandlerClient();
  const result = await listAdminWallets(supabase, { search, page, limit });
  if (!result) return NextResponse.json({ error: "Failed to fetch wallets" }, { status: 500 });
  return NextResponse.json(result);
});
