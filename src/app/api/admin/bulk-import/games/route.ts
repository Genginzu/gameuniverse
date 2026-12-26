import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { BULK_IMPORTABLE_COLUMNS, isBulkFieldAlias } from "@/lib/services/igdb-fields/registry";
import { listGamesMissingField } from "@/lib/services/admin-bulk-import/gameFieldGaps";
import { defineRoute, validationError } from "@/lib/api/route";

/**
 * GET /api/admin/bulk-import/games?field=cover&limit=20&offset=0
 * Returns games missing the specified field data (max 1000 per request),
 * excluding games where the field has been manually overridden by an admin.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = request.nextUrl;
  const field = searchParams.get("field");
  const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10), 1000);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  if (!isBulkFieldAlias(field)) {
    throw validationError(
      undefined,
      "Invalid field. Valid: " + Object.keys(BULK_IMPORTABLE_COLUMNS).join(", ")
    );
  }

  const supabase = await createRouteHandlerClient();
  const page = await listGamesMissingField(supabase, field, limit, offset);
  if (!page) return NextResponse.json({ error: "Failed to fetch games" }, { status: 500 });
  return NextResponse.json(page);
});
