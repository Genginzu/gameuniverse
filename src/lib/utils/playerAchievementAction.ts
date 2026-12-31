import type { AdminAchievement, PlayerAchievementActionFailure } from "@/types/admin-achievements";

const PLAYER_ACHIEVEMENTS_PATH = "/api/admin/achievements/players";

/** A refused assign/revoke request; `failure` tells the UI which message to show. */
export class PlayerAchievementActionError extends Error {
  constructor(
    readonly failure: PlayerAchievementActionFailure,
    message: string
  ) {
    super(message);
    this.name = "PlayerAchievementActionError";
  }
}

export function playerAchievementsUrl(userId: string): string {
  return `${PLAYER_ACHIEVEMENTS_PATH}?userId=${encodeURIComponent(userId)}`;
}

/** POST assigns, DELETE revokes. Throws a PlayerAchievementActionError when refused. */
export async function sendPlayerAchievementAction(
  method: "POST" | "DELETE",
  userId: string,
  achievementKey: string
): Promise<void> {
  const response = await fetch(PLAYER_ACHIEVEMENTS_PATH, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId, achievementKey }),
  });
  if (response.ok) return;

  const body = await response.json().catch(() => ({}));
  const failure: PlayerAchievementActionFailure =
    body.reason === "already_assigned" || body.reason === "not_assigned" ? body.reason : "generic";
  throw new PlayerAchievementActionError(
    failure,
    body.error || `Player achievement request failed (${response.status})`
  );
}

export function actionFailureOf(error: unknown): PlayerAchievementActionFailure {
  return error instanceof PlayerAchievementActionError ? error.failure : "generic";
}

/** The achievement name in the current locale (French is the reference). */
export function localizedAchievementName(achievement: AdminAchievement, locale: string): string {
  return locale === "en" ? achievement.nameEn : achievement.nameFr;
}
