import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import {
  communityExists,
  deleteAdminCommunity,
  setCommunityVisibility,
} from "@/lib/services/adminCommunityService";

const visibilitySchema = z.object({ visibility: z.enum(["public", "private"]) });

/**
 * PATCH /api/admin/communities/[id] — Suspend or restore a community.
 * Suspending forces visibility to "private" (hides it from public listing
 * and search without deleting data). Restoring sets it back to "public".
 * Body: { visibility: "public" | "private" }
 */
export const PATCH = defineRoute(
  { auth: "admin", body: visibilitySchema },
  async ({ params, body }) => {
    const { id: communityId } = params;
    if (!communityId) throw validationError(undefined, "Community ID is required");

    const supabase = await createRouteHandlerClient();
    if (!(await communityExists(supabase, communityId))) throw notFound("Community not found");

    if (!(await setCommunityVisibility(supabase, communityId, body.visibility))) {
      return NextResponse.json({ error: "Failed to update community" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }
);

/**
 * DELETE /api/admin/communities/[id] — Permanently delete a community and its
 * members/posts (cascade).
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id: communityId } = params;
  if (!communityId) throw validationError(undefined, "Community ID is required");

  const supabase = await createRouteHandlerClient();
  if (!(await communityExists(supabase, communityId))) throw notFound("Community not found");

  if (!(await deleteAdminCommunity(supabase, communityId))) {
    return NextResponse.json({ error: "Failed to delete community" }, { status: 500 });
  }
  return NextResponse.json({ success: true });
});
