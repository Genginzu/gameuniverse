import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import {
  type ReviewFailure,
  deleteAdminReview,
  getAdminReview,
  updateAdminReview,
} from "@/lib/services/adminReviewDetailService";
import { reviewSchema } from "@/lib/validations/review";

function failureResponse(failure: ReviewFailure): NextResponse {
  if (failure.status === "not_found") throw notFound("Review not found");
  return NextResponse.json({ error: failure.message }, { status: 500 });
}

/**
 * GET /api/admin/reviews/[id] — Full review detail for editing
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  if (!params.id) throw validationError(undefined, "Review ID is required");
  const supabase = await createRouteHandlerClient();
  const result = await getAdminReview(supabase, params.id);
  if (result.status !== "found") return failureResponse(result);
  return NextResponse.json(result.review);
});

/**
 * PUT /api/admin/reviews/[id] — Update a review
 */
export const PUT = defineRoute({ auth: "admin", body: reviewSchema }, async ({ params, body }) => {
  if (!params.id) throw validationError(undefined, "Review ID is required");
  const supabase = await createRouteHandlerClient();
  const result = await updateAdminReview(supabase, params.id, body);
  if (result.status !== "updated") return failureResponse(result);
  return NextResponse.json(result.review);
});

/**
 * DELETE /api/admin/reviews/[id] — Delete a review
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  if (!params.id) throw validationError(undefined, "Review ID is required");
  const supabase = await createRouteHandlerClient();
  const result = await deleteAdminReview(supabase, params.id);
  if (result.status !== "deleted") return failureResponse(result);
  return NextResponse.json({ success: true });
});
