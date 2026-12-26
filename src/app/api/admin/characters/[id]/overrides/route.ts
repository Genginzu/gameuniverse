import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";
import { listCharacterOverrides } from "@/lib/services/admin-characters/characterOverrides";

/**
 * GET /api/admin/characters/[id]/overrides
 * Returns the list of field overrides (manually modified fields) for a character.
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id: characterId } = params;
  if (!characterId) throw validationError(undefined, "Character ID is required");

  const supabase = await createRouteHandlerClient();
  const result = await listCharacterOverrides(supabase, characterId);
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });
  return NextResponse.json({ overrides: result.overrides });
});
