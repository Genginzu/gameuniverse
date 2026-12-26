import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound, validationError } from "@/lib/api/route";
import { commentSchema } from "@/lib/validations/comment";
import {
  createCharacterComment,
  listCharacterComments,
  updateCharacterComment,
} from "@/lib/services/characterCommentsServerService";

/** characterId is read from the raw body, so the shared form schema must not strip it. */
const commentBodySchema = commentSchema.extend({ characterId: z.unknown().optional() });

/**
 * GET /api/comments?characterId=<uuid>
 *
 * Returns all comments for a character, sorted by date descending,
 * with player profiles and whether the current user has commented.
 */
export const GET = defineRoute({ auth: "optional" }, async ({ request, user }) => {
  const characterId = request.nextUrl.searchParams.get("characterId");
  if (!characterId) {
    throw validationError(undefined, "characterId query parameter is required");
  }

  const supabase = await createRouteHandlerClient();
  const result = await listCharacterComments(supabase, characterId, user?.id ?? null);
  if (result.status === "character_not_found") throw notFound("Character not found");
  if (result.status === "error") {
    return NextResponse.json({ error: "Failed to fetch comments" }, { status: 500 });
  }
  return NextResponse.json(result.response);
});

/**
 * POST /api/comments
 *
 * Create a new comment for a character. Validates input with commentSchema.
 * Returns 409 if the user has already commented on this character.
 */
export const POST = defineRoute(
  { auth: "required", rateLimit: "comment", writesContent: true, body: commentBodySchema },
  async ({ user, body }) => {
    const characterId = body.characterId as string;
    if (!characterId) {
      throw validationError(undefined, "characterId is required");
    }

    const supabase = await createRouteHandlerClient();
    const result = await createCharacterComment(supabase, user.id, characterId, body.content);
    switch (result.status) {
      case "character_not_found":
        throw notFound("Character not found");
      case "duplicate":
        throw conflict("Vous avez déjà laissé un commentaire pour ce personnage");
      case "error":
        return NextResponse.json({ error: "Failed to create comment" }, { status: 500 });
      case "ok":
        return NextResponse.json({ success: true, comment: result.comment }, { status: 201 });
    }
  }
);

/**
 * PUT /api/comments
 *
 * Update an existing comment. Only the comment author can update their comment.
 */
export const PUT = defineRoute(
  { auth: "required", rateLimit: "comment", writesContent: true, body: commentBodySchema },
  async ({ user, body }) => {
    const characterId = body.characterId as string;
    if (!characterId) {
      throw validationError(undefined, "characterId is required");
    }

    const supabase = await createRouteHandlerClient();
    const comment = await updateCharacterComment(supabase, user.id, characterId, body.content);
    if (!comment) {
      return NextResponse.json({ error: "Failed to update comment" }, { status: 500 });
    }
    return NextResponse.json({ success: true, comment });
  }
);
