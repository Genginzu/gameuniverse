import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { restoreRecommendation } from "@/lib/services/recommendationDismissals";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { recommendationDismissalParamsSchema } from "@/lib/validations/recommendation";

// DELETE /api/recommendations/dismissals/[gameId] — undo a "not interested".
export const DELETE = defineRoute(
  {
    auth: "required",
    rateLimit: "recommendationFeedback",
    params: recommendationDismissalParamsSchema,
  },
  async ({ user, params }) => {
    const supabase = await createRouteHandlerClient();
    if (!(await restoreRecommendation(supabase, user.id, params.gameId))) {
      return NextResponse.json({ error: "Failed to restore recommendation" }, { status: 500 });
    }
    return NextResponse.json({ dismissed: false, gameId: params.gameId });
  }
);
