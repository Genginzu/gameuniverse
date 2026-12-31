import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { adminRatingFormSchema } from "@/lib/validations/admin-rating-form";
import {
  countRatingGames,
  deleteAdminRating,
  getAdminRating,
  ratingExists,
  updateAdminRating,
} from "@/lib/services/admin-age-classifications/ratings";

/**
 * GET /api/admin/age-classifications/[id]/ratings/[ratingId] - Get a single rating with translations
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const rating = await getAdminRating(supabase, params.id, params.ratingId);
  if (!rating) throw notFound("Rating not found");
  return NextResponse.json({ rating });
});

/**
 * PUT /api/admin/age-classifications/[id]/ratings/[ratingId] - Update a rating with translations
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminRatingFormSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminRating(supabase, params.id, params.ratingId, body);
    if (result.status === "not_found") throw notFound("Rating not found");
    if (result.status === "conflict") {
      throw conflict("A rating with this code already exists in this system");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ rating: result.rating });
  }
);

/**
 * DELETE /api/admin/age-classifications/[id]/ratings/[ratingId] - Delete a rating
 * Translations are deleted by cascade. Only allowed if not associated with games.
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id, ratingId } = params;
  const supabase = await createRouteHandlerClient();
  if (!(await ratingExists(supabase, id, ratingId))) throw notFound("Rating not found");

  const usageCount = await countRatingGames(supabase, ratingId);
  if (usageCount > 0) throw conflict("Rating is in use", { type: "IN_USE", usageCount });

  const failure = await deleteAdminRating(supabase, ratingId);
  if (failure) return NextResponse.json({ error: failure.message }, { status: 500 });
  return NextResponse.json({ success: true });
});
