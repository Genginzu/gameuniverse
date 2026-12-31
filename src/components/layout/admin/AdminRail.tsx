"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";

import { usePathname } from "@/i18n/navigation";
import { ADMIN_NAV_CATEGORIES, resolveAdminActiveNav } from "@/lib/navigation";
import type { AdminUser } from "@/types/admin-auth";
import type { AdminNavCategoryKey } from "@/types/navigation";

import { AdminSidebarUserMenu } from "./AdminSidebarUserMenu";

interface AdminRailProps {
  user: AdminUser;
  signOut: () => Promise<void>;
  /** Category whose sub-sidebar is open; it takes the highlight over the location. */
  openCategory: AdminNavCategoryKey | null;
  onToggleCategory: (key: AdminNavCategoryKey) => void;
}

const BUTTON_BASE =
  "relative flex h-10 shrink-0 items-center rounded-xl transition-colors duration-200";

/**
 * Admin counterpart of `EditorialRail`: one icon per category, a burger that
 * widens the rail to show labels, and the user menu at the bottom.
 */
export function AdminRail({ user, signOut, openCategory, onToggleCategory }: AdminRailProps) {
  const t = useTranslations("admin");
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const highlighted = openCategory ?? resolveAdminActiveNav(pathname).activeCategoryKey;

  const layout = expanded ? "w-full gap-3 px-3" : "w-10 justify-center";

  return (
    <aside
      aria-label={t("nav.railAriaLabel")}
      className={`flex h-full flex-col border-r border-gray-200 bg-white transition-[width] duration-200 dark:border-gray-700 dark:bg-gray-950 ${
        expanded ? "w-[220px]" : "w-14"
      }`}
    >
      <div
        className={`flex h-14 shrink-0 items-center border-b border-gray-200 dark:border-gray-700 ${
          expanded ? "px-2" : "justify-center"
        }`}
      >
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-label={t("nav.railToggle")}
          aria-expanded={expanded}
          className="text-palette-primary-500 hover:bg-palette-primary-500/15 grid size-10 shrink-0 place-items-center rounded-xl bg-gray-100 transition-colors dark:bg-white/5"
        >
          <Icon icon="lucide:menu" className="size-5" />
        </button>
      </div>

      <div
        className={`flex flex-1 flex-col gap-1 py-4 ${expanded ? "items-stretch px-2" : "items-center"}`}
      >
        <nav className={`flex flex-col gap-1 ${expanded ? "items-stretch" : "items-center"}`}>
          {ADMIN_NAV_CATEGORIES.map((category) => {
            const isActive = highlighted === category.key;
            const label = t(category.labelKey);
            return (
              <button
                key={category.key}
                type="button"
                onClick={() => onToggleCategory(category.key)}
                aria-label={label}
                aria-pressed={isActive}
                title={label}
                data-category={category.key}
                className={`${BUTTON_BASE} ${layout} ${
                  isActive
                    ? "bg-palette-primary-500/15 text-palette-primary-600 dark:text-palette-primary-400"
                    : "text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white"
                }`}
              >
                <Icon icon={category.icon} className="size-4 shrink-0" />
                {expanded && <span className="text-sm whitespace-nowrap">{label}</span>}
                {isActive && (
                  <span
                    aria-hidden
                    className="bg-palette-primary-500 absolute top-1/2 -left-1 h-6 w-1 -translate-y-1/2 rounded-r-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto w-full pt-4">
          <AdminSidebarUserMenu user={user} signOut={signOut} compact={!expanded} />
        </div>
      </div>
    </aside>
  );
}
