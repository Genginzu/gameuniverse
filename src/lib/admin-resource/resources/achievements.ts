import { defineAdminResource } from "@/lib/admin-resource/defineAdminResource";
import type { AdminAchievement } from "@/types/admin-achievements";

export const achievementsResource = defineAdminResource<AdminAchievement>({
  path: "/api/admin/achievements",
  listKey: "achievements",
  keyOf: (achievement) => achievement.id,
  defaultSort: { field: "sort_order", order: "asc" },
  localized: true,
  usage: true,
  forceDelete: true,
});

/**
 * The whole catalog in one page (the list route caps `limit` at 100), for the
 * player achievement manager which assigns from every achievement.
 */
export const achievementCatalogResource = defineAdminResource<AdminAchievement>({
  path: "/api/admin/achievements",
  listKey: "achievements",
  keyOf: (achievement) => achievement.id,
  defaultSort: { field: "sort_order", order: "asc" },
  localized: true,
  pageSize: 100,
});
