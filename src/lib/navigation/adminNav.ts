import type { AdminNavCategory, AdminNavCategoryKey } from "@/types/navigation";

import { resolveActiveHref } from "./linkMatching";

export const ADMIN_NAV_CATEGORIES: readonly AdminNavCategory[] = [
  {
    key: "games",
    icon: "fa:gamepad",
    labelKey: "nav.gamesCategory",
    items: [
      { href: "/admin/games", icon: "fa:gamepad", labelKey: "nav.games" },
      { href: "/admin/genres", icon: "fa:list", labelKey: "nav.genres" },
      { href: "/admin/franchises", icon: "lucide:library-big", labelKey: "nav.franchises" },
      { href: "/admin/companies", icon: "fa:building", labelKey: "nav.companies" },
      { href: "/admin/platforms", icon: "fa:desktop", labelKey: "nav.platforms" },
      { href: "/admin/languages", icon: "fa:globe", labelKey: "nav.languages" },
      {
        href: "/admin/age-classifications",
        icon: "lucide:shield",
        labelKey: "nav.ageClassifications",
      },
      { href: "/admin/reviews", icon: "fa:star", labelKey: "nav.reviews" },
      { href: "/admin/bulk-import", icon: "lucide:download", labelKey: "nav.bulkImport" },
    ],
  },
  {
    key: "characters",
    icon: "lucide:user-round",
    labelKey: "nav.charactersCategory",
    items: [
      { href: "/admin/characters", icon: "lucide:user-round", labelKey: "nav.characters" },
      { href: "/admin/roles", icon: "fa:id-badge", labelKey: "nav.characterRoles" },
      { href: "/admin/genders", icon: "fa:venus-mars", labelKey: "nav.characterGenders" },
      { href: "/admin/species", icon: "fa:paw", labelKey: "nav.characterSpecies" },
      { href: "/admin/comments", icon: "lucide:message-circle", labelKey: "nav.comments" },
      {
        href: "/admin/bulk-import-characters",
        icon: "lucide:download",
        labelKey: "nav.bulkImportCharacters",
      },
    ],
  },
  {
    key: "players",
    icon: "lucide:users",
    labelKey: "nav.playersCategory",
    items: [
      { href: "/admin/achievements", icon: "fa:trophy", labelKey: "nav.achievements" },
      {
        href: "/admin/achievements/players",
        icon: "lucide:award",
        labelKey: "nav.playerAchievements",
      },
      { href: "/admin/groups", icon: "lucide:users", labelKey: "nav.groups" },
      { href: "/admin/communities", icon: "fa:globe", labelKey: "nav.communities" },
      { href: "/admin/reports", icon: "lucide:flag", labelKey: "nav.reports" },
      {
        href: "/admin/account-deletions",
        icon: "lucide:user-x",
        labelKey: "nav.accountDeletions",
      },
    ],
  },
  {
    key: "esport",
    icon: "lucide:trophy",
    labelKey: "nav.esportCategory",
    items: [
      { href: "/admin/esport", icon: "lucide:trophy", labelKey: "nav.esport" },
      { href: "/admin/esport/sync", icon: "lucide:refresh-cw", labelKey: "nav.esportSync" },
    ],
  },
  {
    key: "tools",
    icon: "lucide:wrench",
    labelKey: "nav.toolsCategory",
    items: [
      { href: "/admin/translations", icon: "mdi:translate", labelKey: "nav.translations" },
      {
        href: "/admin/home-showcase",
        icon: "lucide:layout-template",
        labelKey: "nav.homeShowcase",
      },
      { href: "/admin/global-sync", icon: "lucide:refresh-cw", labelKey: "nav.globalSync" },
      { href: "/admin/library-sync", icon: "lucide:link", labelKey: "nav.librarySync" },
      { href: "/admin/webhooks", icon: "lucide:webhook", labelKey: "nav.webhooks" },
    ],
  },
];

export const ADMIN_NAV_CATEGORY_KEYS: readonly AdminNavCategoryKey[] = ADMIN_NAV_CATEGORIES.map(
  (category) => category.key
);

// Every admin link owns its sub-pages (edit forms, detail views).
const MATCHABLE_ITEMS = ADMIN_NAV_CATEGORIES.flatMap((category) =>
  category.items.map((item) => ({ href: item.href, match: "prefix" as const }))
);

export interface AdminActiveNav {
  activeHref: string | null;
  activeCategoryKey: AdminNavCategoryKey | null;
}

/**
 * Most specific link wins: /admin/achievements/players does not also light
 * /admin/achievements. The active category is the one owning that link.
 */
export function resolveAdminActiveNav(pathname: string): AdminActiveNav {
  const activeHref = resolveActiveHref(MATCHABLE_ITEMS, { pathname });
  const owner = ADMIN_NAV_CATEGORIES.find((category) =>
    category.items.some((item) => item.href === activeHref)
  );
  return { activeHref, activeCategoryKey: owner?.key ?? null };
}
