import { NextResponse } from "next/server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { adminCharacterFormSchema } from "@/lib/validations/admin-character-form";
import { getAdminCharacterDetail } from "@/lib/services/admin-characters/characterDetail";
import { updateAdminCharacter } from "@/lib/services/admin-characters/characterUpdate";
import { deleteAdminCharacter } from "@/lib/services/admin-characters/characterDelete";

/** GET /api/admin/characters/[id] - Full character details for editing */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id: characterId } = params;

  if (!characterId) throw validationError(undefined, "Character ID is required");

  const result = await getAdminCharacterDetail(characterId);

  if (result.status === "not_found") throw notFound("Character not found");
  if (result.status === "error") {
    return NextResponse.json({ error: "Failed to fetch character details" }, { status: 500 });
  }

  return NextResponse.json(result.character);
});

/** PUT /api/admin/characters/[id] - Full update with relation replacement */
export const PUT = defineRoute(
  { auth: "admin", body: adminCharacterFormSchema },
  async ({ params, body, user }) => {
    const { id: characterId } = params;

    if (!characterId) throw validationError(undefined, "Character ID is required");

    const result = await updateAdminCharacter(characterId, body, user.id);

    if (result.status === "not_found") throw notFound("Character not found");
    if (result.status === "duplicate_slug") {
      throw validationError(undefined, "Character with this slug already exists");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({
      message: "Character updated successfully",
      characterId,
    });
  }
);

/** DELETE /api/admin/characters/[id] - Delete with cascade */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id: characterId } = params;

  if (!characterId) throw validationError(undefined, "Character ID is required");

  const result = await deleteAdminCharacter(characterId);

  if (result.status === "not_found") throw notFound("Character not found");
  if (result.status === "error") {
    return NextResponse.json({ error: "Failed to delete character" }, { status: 500 });
  }

  return NextResponse.json({
    message: "Character deleted successfully",
    characterId,
    slug: result.slug,
  });
});
