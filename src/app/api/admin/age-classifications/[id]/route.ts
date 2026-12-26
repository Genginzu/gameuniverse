import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { conflict, defineRoute, notFound } from "@/lib/api/route";
import { adminRatingSystemFormSchema } from "@/lib/validations/admin-rating-system-form";
import {
  countSystemChildren,
  deleteAdminRatingSystem,
  getAdminRatingSystem,
  ratingSystemExists,
  updateAdminRatingSystem,
} from "@/lib/services/admin-age-classifications/ratingSystems";

/**
 * GET /api/admin/age-classifications/[id] - Get a single rating system with counts
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const supabase = await createRouteHandlerClient();
  const ratingSystem = await getAdminRatingSystem(supabase, params.id);
  if (!ratingSystem) throw notFound("Rating system not found");
  return NextResponse.json({ ratingSystem });
});

/**
 * PUT /api/admin/age-classifications/[id] - Update a rating system
 */
export const PUT = defineRoute(
  { auth: "admin", body: adminRatingSystemFormSchema },
  async ({ params, body }) => {
    const supabase = await createRouteHandlerClient();
    const result = await updateAdminRatingSystem(supabase, params.id, body);
    if (result.status === "not_found") throw notFound("Rating system not found");
    if (result.status === "conflict") {
      throw conflict("A rating system with this code already exists");
    }
    if (result.status === "failed") {
      return NextResponse.json({ error: result.message }, { status: 500 });
    }
    return NextResponse.json({ ratingSystem: result.ratingSystem });
  }
);

/**
 * DELETE /api/admin/age-classifications/[id] - Delete a rating system
 * Only allowed if no ratings or content_descriptors are associated
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id } = params;
  const supabase = await createRouteHandlerClient();
  if (!(await ratingSystemExists(supabase, id))) throw notFound("Rating system not found");

  const { ratingsCount, descriptorsCount } = await countSystemChildren(supabase, id);
  const totalUsage = ratingsCount + descriptorsCount;
  if (totalUsage > 0) {
    throw conflict("Rating system is in use", {
      type: "IN_USE",
      usageCount: totalUsage,
      ratingsCount,
      descriptorsCount,
    });
  }

  const failure = await deleteAdminRatingSystem(supabase, id);
  if (failure) return NextResponse.json({ error: failure.message }, { status: 500 });
  return NextResponse.json({ success: true });
});
