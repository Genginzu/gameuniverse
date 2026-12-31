import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  CHARACTER_IMPORTABLE_FIELDS,
  isCharacterBulkField,
  listCharactersMissingImage,
} from "@/lib/services/admin-bulk-import/characterFieldGaps";
import { defineRoute, validationError } from "@/lib/api/route";

/**
 * GET /api/admin/bulk-import-characters/characters?field=image&limit=20&offset=0
 * The gap RPC and its attempts table are server-only: service-role client.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request }) => {
  const { searchParams } = request.nextUrl;
  const field = searchParams.get("field");
  const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10), 1000);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  if (!isCharacterBulkField(field)) {
    throw validationError(
      undefined,
      "Invalid field. Valid: " + Object.keys(CHARACTER_IMPORTABLE_FIELDS).join(", ")
    );
  }

  const page = await listCharactersMissingImage(getSupabaseAdmin(), limit, offset);
  if (!page) return NextResponse.json({ error: "Failed to fetch characters" }, { status: 500 });
  return NextResponse.json(page);
});
