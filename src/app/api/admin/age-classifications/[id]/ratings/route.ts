import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { adminRatingFormSchema } from "@/lib/validations/admin-rating-form";
import {
  createAdminRating,
  listAdminRatings,
} from "@/lib/services/admin-age-classifications/ratings";
import { ratingSystemExists } from "@/lib/services/admin-age-classifications/ratingSystems";

/**
 * GET /api/admin/age-classifications/[id]/ratings - Ratings of a system with translations
 */
export const GET = defineRoute({ auth: "admin" }, async ({ request, params }) => {
  const { id } = params;
  const search = new URL(request.url).searchParams.get("search") ?? "";
  const supabase = await createRouteHandlerClient();
  if (!(await ratingSystemExists(supabase, id))) throw notFound("Rating system not found");

  const result = await listAdminRatings(supabase, id, search);
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json({ ratings: result.ratings });
});

/**
 * POST /api/admin/age-classifications/[id]/ratings - Create a new rating with translations
 */
export const POST = defineRoute(
  { auth: "admin", body: adminRatingFormSchema },
  async ({ params, body }) => {
    const { id } = params;
    const supabase = await createRouteHandlerClient();
    if (!(await ratingSystemExists(supabase, id))) throw notFound("Rating system not found");

    const result = await createAdminRating(supabase, id, body);
    if (result.status === "conflict") {
      throw conflict("A rating with this code already exists in this system");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ rating: result.rating }, { status: 201 });
  }
);
