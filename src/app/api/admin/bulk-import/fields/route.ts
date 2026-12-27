import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { countMissingGameFields } from "@/lib/services/admin-bulk-import/gameFieldGaps";
import { defineRoute } from "@/lib/api/route";

/**
 * GET /api/admin/bulk-import/fields
 * Returns the count of IGDB-linked games missing data for each importable field,
 * excluding games where the field has been manually overridden by an admin.
 */
export const GET = defineRoute({ auth: "admin" }, async () => {
  const supabase = getSupabaseAdmin();
  return NextResponse.json(await countMissingGameFields(supabase));
});
