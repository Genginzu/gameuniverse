import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import {
  deleteAdminGroup,
  setAdminGroupVisibility,
  type AdminGroupWriteResult,
} from "@/lib/services/adminGroupService";

const visibilitySchema = z.object({ visibility: z.enum(["public", "private"]) });

function writeResponse(result: AdminGroupWriteResult, failureMessage: string) {
  if (result === "not_found") throw notFound("Group not found");
  if (result === "failed") return NextResponse.json({ error: failureMessage }, { status: 500 });
  return NextResponse.json({ success: true });
}

/**
 * PATCH /api/admin/groups/[id] — Suspend or restore a group.
 * Suspending forces visibility to "private" (hides it from public listing
 * and search without deleting data). Restoring sets it back to "public".
 * Body: { visibility: "public" | "private" }
 */
export const PATCH = defineRoute(
  { auth: "admin", body: visibilitySchema },
  async ({ params, body }) => {
    const { id: groupId } = params;
    if (!groupId) throw validationError(undefined, "Group ID is required");

    const supabase = await createRouteHandlerClient();
    const result = await setAdminGroupVisibility(supabase, groupId, body.visibility);
    return writeResponse(result, "Failed to update group");
  }
);

/**
 * DELETE /api/admin/groups/[id] — Permanently delete a group and its members/posts (cascade).
 */
export const DELETE = defineRoute({ auth: "admin" }, async ({ params }) => {
  const { id: groupId } = params;
  if (!groupId) throw validationError(undefined, "Group ID is required");

  const supabase = await createRouteHandlerClient();
  return writeResponse(await deleteAdminGroup(supabase, groupId), "Failed to delete group");
});
