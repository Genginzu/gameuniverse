import { createRouteHandlerClient } from "@/lib/supabase-server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { defineRoute, validationError } from "@/lib/api/route";
import {
  getOwnProfile,
  pickProfileUpdates,
  updateOwnProfile,
} from "@/lib/services/ownProfileService";

const profileUpdateSchema = z.looseObject({});

export const GET = defineRoute({ auth: "required" }, async ({ user }) => {
  const supabase = await createRouteHandlerClient();
  const profile = await getOwnProfile(supabase, user.id);
  if (!profile) {
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }

  // Email is no longer stored in profiles (issue #375); surface the caller's own
  // email from auth.users so the account page keeps showing it.
  return NextResponse.json({ user, profile: { ...profile, email: user.email ?? null } });
});

export const PATCH = defineRoute(
  { auth: "required", rateLimit: "profileUpdate", writesContent: true, body: profileUpdateSchema },
  async ({ user, body }) => {
    const fields = pickProfileUpdates(body);
    if (Object.keys(fields).length === 0) {
      throw validationError(undefined, "No valid fields to update");
    }
    if ("stats_private" in fields && typeof fields.stats_private !== "boolean") {
      throw validationError(undefined, "stats_private must be a boolean");
    }

    const supabase = await createRouteHandlerClient();
    const profile = await updateOwnProfile(supabase, user.id, fields);
    if (!profile) {
      return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
    }
    return NextResponse.json(profile);
  }
);
