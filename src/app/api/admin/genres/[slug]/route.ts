import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute } from "@/lib/api/route";
import { failureResponse } from "@/lib/api/adminGameResponse";
import { genreTranslationSchema } from "@/lib/validations/admin-genre-form";
import {
  deleteAdminGenre,
  getAdminGenre,
  updateAdminGenreTranslations,
} from "@/lib/services/admin-genres/adminGenreDetail";

// Validation schema for PUT body (slug is immutable, not in body)
const updateGenreSchema = z.object({
  translations: z.array(genreTranslationSchema).min(1, "Au moins une traduction est requise"),
});

/**
 * GET /api/admin/genres/[slug] - Get a single genre with all translations and game count
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const result = await getAdminGenre(supabase, params.slug);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ genre: result.value });
});

/**
 * PUT /api/admin/genres/[slug] - Update genre translations (slug is immutable)
 */
export const PUT = defineRoute(
  { auth: "admin", body: updateGenreSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminGenreTranslations(supabase, params.slug, body.translations);
    if (!result.ok) return failureResponse(result);
    return NextResponse.json({ genre: result.value });
  }
);

/**
 * DELETE /api/admin/genres/[slug] - Delete a genre
 * Supports ?force=true to delete even if the genre is used by games.
 * Always refused while groups or communities reference the genre.
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const { searchParams } = new URL(request.url);
  const force = searchParams.get("force") === "true";

  const supabase = await createRouteHandlerClient();
  const result = await deleteAdminGenre(supabase, params.slug, force);
  if (!result.ok) return failureResponse(result);

  if (result.value.status === "blocked") {
    const { blockingCount } = result.value;
    throw conflict("Genre is linked to groups or communities", {
      type: "BLOCKED",
      blockingCount,
      message: `This genre is linked to ${blockingCount} group(s) or community(ies). Remove it from them first.`,
    });
  }

  if (result.value.status === "in_use") {
    const { usageCount } = result.value;
    throw conflict("Genre is in use", {
      type: "IN_USE",
      usageCount,
      message: `This genre is used by ${usageCount} game(s). Use ?force=true to delete anyway.`,
    });
  }

  return NextResponse.json({ success: true });
});
