import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute } from "@/lib/api/route";
import { logger } from "@/lib/logger";
import { getLinkedPlatformSuggestions } from "@/lib/services/linkedPlatformSuggestions";

export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  try {
    const supabase = await createRouteHandlerClient();
    const suggestions = await getLinkedPlatformSuggestions(supabase, user.id);
    return NextResponse.json({ suggestions });
  } catch (err) {
    logger.error("Failed to compute platform suggestions", { userId: user.id, err });
    return NextResponse.json({ error: "Failed to compute suggestions" }, { status: 500 });
  }
});
