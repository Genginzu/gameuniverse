import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, validationError } from "@/lib/api/route";
import {
  adminCharacterFormSchema,
  adminCharacterQuerySchema,
} from "@/lib/validations/admin-character-form";
import { characterFormToPayload } from "@/lib/utils/character-form-utils";
import { listAdminCharacters } from "@/lib/services/admin-characters/characterList";
import { createAdminCharacter } from "@/lib/services/admin-characters/characterCreate";

/**
 * GET /api/admin/characters - List characters with pagination, search, sort
 */
export const GET = defineRoute(
  { auth: "admin", query: adminCharacterQuerySchema },
  async ({ query }) => {
    const { page, limit } = query;
    const supabase = await createRouteHandlerClient();
    const result = await listAdminCharacters(supabase, query);
    if (!result.ok) return NextResponse.json({ error: result.message }, { status: 500 });

    const { characters, totalCount } = result;
    const totalPages = Math.ceil(totalCount / limit);
    return NextResponse.json({
      characters,
      pagination: {
        currentPage: page,
        totalPages,
        totalCount,
        limit,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  }
);

/**
 * POST /api/admin/characters - Create a new character with relations
 */
export const POST = defineRoute(
  { auth: "admin", body: adminCharacterFormSchema },
  async ({ body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await createAdminCharacter(supabase, characterFormToPayload(body));

    if (result.status === "slug_taken") {
      throw validationError(undefined, "Character with this slug already exists");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: "Failed to create character" }, { status: 500 });
    }
    if (result.status === "relations_failed") {
      return NextResponse.json(
        { error: "Failed to create character with related data", details: result.details },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { message: "Character created successfully", character: result.character },
      { status: 201 }
    );
  }
);
