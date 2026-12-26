import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { countMissingCharacterFields } from "@/lib/services/admin-bulk-import/characterFieldGaps";
import { defineRoute } from "@/lib/api/route";

/**
 * GET /api/admin/bulk-import-characters/fields
 * Returns the count of IGDB-linked characters missing data for each field.
 */
export const GET = defineRoute({ auth: "admin" }, async () => {
  const supabase = await createRouteHandlerClient();
  return NextResponse.json(await countMissingCharacterFields(supabase));
});
