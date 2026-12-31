/**
 * Types pour l'administration des succès (achievements).
 * Réutilise les types partagés de achievement.ts.
 */

import type { AchievementCategory, AchievementTier } from "./achievement";

/** Type pour la liste admin (inclut tous les champs non-localisés) */
export interface AdminAchievement {
  id: string;
  key: string;
  category: AchievementCategory;
  tier: AchievementTier;
  threshold: number;
  xpValue: number;
  icon: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  sortOrder: number;
}

/** An achievement a player holds, as returned by GET /api/admin/achievements/players. */
export interface PlayerUnlockedAchievement {
  key: string;
  unlockedAt: string;
  /** XP granted at unlock (removed on revoke); null for legacy rows. */
  xpAwarded: number | null;
}

/** Why an admin assign/revoke request was refused (drives the toast message). */
export type PlayerAchievementActionFailure = "already_assigned" | "not_assigned" | "generic";

/** Résultat de recherche joueur */
export interface PlayerSearchResult {
  id: string;
  username: string;
  avatarUrl: string | null;
}
