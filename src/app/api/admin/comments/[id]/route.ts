import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { commentSchema } from "@/lib/validations/comment";
import {
  type CommentDetailResult,
  commentExists,
  deleteAdminComment,
  getAdminComment,
  updateAdminComment,
} from "@/lib/services/admin-comments/commentDetail";

function detailResponse(result: CommentDetailResult) {
  if (result.status === "not_found") throw notFound("Comment not found");
  if (result.status === "failed") {
    return NextResponse.json({ error: result.message }, { status: 500 });
  }
  return NextResponse.json(result.comment);
}

/**
 * GET /api/admin/comments/[id] — Full comment detail for editing
 */
export const GET = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id: commentId } = params;
  if (!commentId) throw validationError(undefined, "Comment ID is required");

  const supabase = await createRouteHandlerClient();
  return detailResponse(await getAdminComment(supabase, commentId));
});

/**
 * PUT /api/admin/comments/[id] — Update a comment
 */
export const PUT = defineRoute({ auth: "admin", body: commentSchema }, async ({ params, body }) => {
  const { id: commentId } = params;
  if (!commentId) throw validationError(undefined, "Comment ID is required");

  const supabase = await createRouteHandlerClient();
  return detailResponse(await updateAdminComment(supabase, commentId, body.content));
});

/**
 * DELETE /api/admin/comments/[id] — Delete a comment
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id: commentId } = params;
  if (!commentId) throw validationError(undefined, "Comment ID is required");

  const supabase = await createRouteHandlerClient();
  if (!(await commentExists(supabase, commentId))) throw notFound("Comment not found");

  if (!(await deleteAdminComment(supabase, commentId))) {
    return NextResponse.json({ error: "Failed to delete comment" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
});
