import type { AchievementSortField } from "@/lib/validations/admin-achievement-form";
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENT_TIERS } from "@/types/achievement";
import type { AdminAchievement } from "@/types/admin-achievements";

type Comparator = (a: AdminAchievement, b: AdminAchievement) => number;

function rank(list: readonly string[], value: string): number {
  const index = list.indexOf(value);
  return index === -1 ? list.length : index;
}

const byCategory: Comparator = (a, b) =>
  rank(ACHIEVEMENT_CATEGORIES, a.category) - rank(ACHIEVEMENT_CATEGORIES, b.category);
const byTier: Comparator = (a, b) =>
  rank(ACHIEVEMENT_TIERS, a.tier) - rank(ACHIEVEMENT_TIERS, b.tier);
const bySortOrder: Comparator = (a, b) => a.sortOrder - b.sortOrder;
const byKey: Comparator = (a, b) => a.key.localeCompare(b.key);

function byName(locale: string): Comparator {
  const collator = new Intl.Collator(locale, { sensitivity: "base", numeric: true });
  return (a, b) =>
    collator.compare(locale === "en" ? a.nameEn : a.nameFr, locale === "en" ? b.nameEn : b.nameFr);
}

function primaryComparator(field: AchievementSortField, locale: string): Comparator {
  switch (field) {
    case "key":
      return byKey;
    case "category":
      return byCategory;
    case "tier":
      return byTier;
    case "threshold":
      return (a, b) => a.threshold - b.threshold;
    case "xp_value":
      return (a, b) => a.xpValue - b.xpValue;
    case "name":
      return byName(locale);
    case "sort_order":
      return (a, b) => byCategory(a, b) || bySortOrder(a, b);
  }
}

/**
 * Sorts the admin catalog list. Ties fall back to the catalog display order
 * (category, sort_order) then the unique key, so pages never overlap.
 */
export function sortAdminAchievements(
  achievements: AdminAchievement[],
  field: AchievementSortField,
  order: "asc" | "desc",
  locale: string
): AdminAchievement[] {
  const primary = primaryComparator(field, locale);
  const direction = order === "asc" ? 1 : -1;
  return [...achievements].sort(
    (a, b) => direction * primary(a, b) || byCategory(a, b) || bySortOrder(a, b) || byKey(a, b)
  );
}
