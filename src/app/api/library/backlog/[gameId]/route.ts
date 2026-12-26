import { NextResponse } from "next/server";
import { z } from "zod";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { updateBacklogPriority } from "@/lib/services/library-route/backlogOrdering";

const updateSchema = z.object({
  // 0 none, 1 low, 2 medium, 3 high.
  priority: z.number().int().min(0).max(3),
});

// PATCH /api/library/backlog/[gameId] - Update a backlog entry's priority.
export const PATCH = defineRoute(
  { auth: "required", body: updateSchema },
  async ({ user, params, body }) => {
    const { gameId } = params;
    if (!gameId) {
      throw validationError(undefined, "Game ID is required");
    }

    const supabase = await createRouteHandlerClient();
    const result = await updateBacklogPriority(supabase, user.id, gameId, body.priority);
    if (result === "error") {
      return NextResponse.json({ error: "Failed to update priority" }, { status: 500 });
    }
    if (result === "not_found") throw notFound("Game not found in library");
    return NextResponse.json({ success: true });
  }
);
