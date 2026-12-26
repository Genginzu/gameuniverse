import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { listCharacterRoleFilters } from "@/lib/services/characterRoleFilters";

/**
 * GET /api/roles - Public endpoint returning roles with character counts
 * Used by the character listing filter panel.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request }) => {
  const locale = new URL(request.url).searchParams.get("locale") || "fr";
  const supabase = await createRouteHandlerClient();
  const roles = await listCharacterRoleFilters(supabase, locale);
  if (!roles) {
    return NextResponse.json({ error: "Failed to fetch roles" }, { status: 500 });
  }
  return NextResponse.json({ roles });
});
