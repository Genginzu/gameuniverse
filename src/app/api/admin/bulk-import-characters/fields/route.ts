import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { countMissingCharacterFields } from "@/lib/services/admin-bulk-import/characterFieldGaps";
import { defineRoute } from "@/lib/api/route";

/**
 * GET /api/admin/bulk-import-characters/fields
 * Returns the count of IGDB-linked characters missing data for each field.
 * The count RPC is server-only: service-role client.
 */
export const GET = defineRoute({ auth: "admin" }, async () => {
  return NextResponse.json(await countMissingCharacterFields(getSupabaseAdmin()));
});
