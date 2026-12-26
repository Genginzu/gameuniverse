import { NextResponse } from "next/server";

import { defineRoute } from "@/lib/api/route";
import { dismissRecommendation } from "@/lib/services/recommendationDismissals";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { recommendationDismissalSchema } from "@/lib/validations/recommendation";

// POST /api/recommendations/dismissals — "not interested": the game is never
// recommended to the caller again. Idempotent. RLS limits rows to the caller.
export const POST = defineRoute(
  { auth: "required", rateLimit: "recommendationFeedback", body: recommendationDismissalSchema },
  async ({ user, body }) => {
    const supabase = await createRouteHandlerClient();
    if (!(await dismissRecommendation(supabase, user.id, body.gameId))) {
      return NextResponse.json({ error: "Failed to dismiss recommendation" }, { status: 500 });
    }
    return NextResponse.json({ dismissed: true, gameId: body.gameId }, { status: 201 });
  }
);
