import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { reorderBacklog } from "@/lib/services/library-route/backlogOrdering";

const reorderSchema = z.object({
  // Ordered list of game ids; index becomes the new backlog_position.
  orderedGameIds: z.array(z.uuid()).min(1).max(1000),
});

// PATCH /api/library/backlog/reorder - Persist drag-and-drop ordering.
export const PATCH = defineRoute(
  { auth: "required", body: reorderSchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();
    if (!(await reorderBacklog(supabase, user.id, body.orderedGameIds))) {
      return NextResponse.json({ error: "Failed to reorder backlog" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }
);
