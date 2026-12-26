/**
 * Callbacks back to the Vercel app for logic that wasn't ported to Deno.
 *
 * These two operations touch tables that depend on auth/notification logic
 * we'd rather not duplicate. The Edge Functions invoke an internal Vercel
 * route with a shared secret; the route does the actual work.
 *
 *   - reconcilePlayerTeamHistory: updates esport_player_team_history when
 *     a player's current_team changes.
 *   - resolvePredictionsForMatch: settles esport_predictions for finished
 *     matches with a known winner (notifications, GU coins, etc.).
 */

import { callVercel } from "../vercel-callback.ts";
import type { PlayerTeamHistoryInput } from "./ingest/types.ts";

export async function reconcilePlayerTeamHistory(inputs: PlayerTeamHistoryInput[]): Promise<void> {
  if (inputs.length === 0) return;
  await callVercel("/api/internal/esport/reconcile-history", { inputs });
}

export async function resolvePredictionsForMatch(
  matchPandaId: number,
  winnerPandaId: number
): Promise<void> {
  await callVercel("/api/internal/esport/resolve-predictions", {
    matchPandaId,
    winnerPandaId,
  });
}
