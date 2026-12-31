/**
 * Types partagés pour le système de succès (achievements).
 * Utilisés par les services, API routes et composants UI.
 */

/** Display order of the categories (admin form, admin list sort). */
export const ACHIEVEMENT_CATEGORIES = [
  "library",
  "playtime",
  "reviews",
  "social",
  "collections",
] as const;

export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];

/** Ascending difficulty: the admin list sorts tiers in this order, not alphabetically. */
export const ACHIEVEMENT_TIERS = ["bronze", "silver", "gold"] as const;

export type AchievementTier = (typeof ACHIEVEMENT_TIERS)[number];

export interface PlayerAchievementWithDetails {
  key: string;
  category: AchievementCategory;
  tier: AchievementTier;
  threshold: number;
  xpValue: number;
  icon: string;
  /** Localisé selon la langue active */
  name: string;
  /** Localisé selon la langue active */
  description: string;
  unlockedAt: string | null;
  sortOrder: number;
}

export interface PlayerXpStats {
  xpTotal: number;
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPercent: number;
}
