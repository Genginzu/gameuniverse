import { NextResponse } from "next/server";
import { z } from "zod";
import type { User } from "@supabase/supabase-js";
import { createRouteHandlerClient } from "@/lib/supabase-server";
import { validatePlayerId } from "@/lib/utils/statsFormatters";
import {
  createPlayerGoal,
  deletePlayerGoal,
  playerGoalExists,
  updatePlayerGoal,
} from "@/lib/services/playerGoalService";
import { defineRoute, forbidden, notFound, validationError } from "@/lib/api/route";

const VALID_GOAL_TYPES = [
  "games_to_complete",
  "play_time_hours",
  "reviews_to_write",
  "collections_to_create",
] as const;

// Field values are checked in the handlers so the dedicated 400/404 messages stay unchanged.
const createGoalSchema = z.object({
  goal_type: z.any().optional(),
  target_value: z.any().optional(),
  deadline: z.any().optional(),
});

const updateGoalSchema = z.object({
  id: z.any().optional(),
  target_value: z.any().optional(),
  deadline: z.any().optional(),
});

const internalServerError = () =>
  NextResponse.json({ error: "Internal server error" }, { status: 500 });

/** Verify the caller owns the player profile. Returns the user id and a Supabase client. */
async function authorizeOwner(user: User, playerId: string) {
  if (!validatePlayerId(playerId)) {
    throw validationError(undefined, "Format d'identifiant invalide");
  }

  if (user.id !== playerId) {
    throw forbidden("Non autorisé");
  }

  const supabase = await createRouteHandlerClient();
  return { userId: user.id, supabase };
}

async function readGoalIdFromBody(request: Request): Promise<string | null> {
  try {
    const body = await request.json();
    return body.id;
  } catch {
    return null;
  }
}

/** POST — Create a new personal goal */
export const POST = defineRoute(
  { auth: "required", rateLimit: "goal", body: createGoalSchema },
  async ({ user, params, body }) => {
    const { userId, supabase } = await authorizeOwner(user, params.id);
    const { goal_type, target_value, deadline } = body;

    if (!VALID_GOAL_TYPES.includes(goal_type)) {
      throw validationError(undefined, "Type d'objectif invalide");
    }

    if (typeof target_value !== "number" || target_value <= 0) {
      throw validationError(undefined, "Valeur cible invalide");
    }

    const result = await createPlayerGoal(supabase, userId, { goal_type, target_value, deadline });
    if (!result.ok) return internalServerError();

    return NextResponse.json(result.goal, { status: 201 });
  }
);

/** PUT — Update an existing goal */
export const PUT = defineRoute(
  { auth: "required", body: updateGoalSchema },
  async ({ user, params, body }) => {
    const { userId, supabase } = await authorizeOwner(user, params.id);
    const { id, target_value, deadline } = body;

    if (!id) throw notFound("Objectif non trouvé");

    if (target_value !== undefined && (typeof target_value !== "number" || target_value <= 0)) {
      throw validationError(undefined, "Valeur cible invalide");
    }

    if (!(await playerGoalExists(supabase, userId, id))) {
      throw notFound("Objectif non trouvé");
    }

    const updates: Record<string, unknown> = {};
    if (target_value !== undefined) updates.target_value = target_value;
    if (deadline !== undefined) updates.deadline = deadline;

    const result = await updatePlayerGoal(supabase, userId, id, updates);
    if (!result.ok) return internalServerError();

    return NextResponse.json(result.goal);
  }
);

/** DELETE — Delete a goal */
export const DELETE = defineRoute({ auth: "required" }, async ({ request, user, params }) => {
  const { userId, supabase } = await authorizeOwner(user, params.id);

  const goalId =
    new URL(request.url).searchParams.get("id") || (await readGoalIdFromBody(request));

  if (!goalId) throw notFound("Objectif non trouvé");

  if (!(await playerGoalExists(supabase, userId, goalId))) {
    throw notFound("Objectif non trouvé");
  }

  if (!(await deletePlayerGoal(supabase, userId, goalId))) return internalServerError();

  return new NextResponse(null, { status: 204 });
});
