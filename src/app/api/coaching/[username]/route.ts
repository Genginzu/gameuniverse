import { NextResponse } from "next/server";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { defineRoute, notFound, validationError } from "@/lib/api/route";
import { getPublicCoachProfile } from "@/lib/services/coaching/coachPublicProfileService";

/** GET /api/coaching/[username] — Public coach profile by username. */
export const GET = defineRoute({ auth: "optional" }, async ({ params }) => {
  const { username } = params;
  if (!username) throw validationError(undefined, "Username is required");

  const supabase = await createRouteHandlerClient();
  const result = await getPublicCoachProfile(supabase, username);

  if (!result.ok) {
    throw notFound(
      result.reason === "player_not_found" ? "Player not found" : "Active coach profile not found"
    );
  }

  return NextResponse.json(result.body);
});
