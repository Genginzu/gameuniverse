"use client";

import { useRef, type RefObject } from "react";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { useDismissableLayer } from "@/hooks/useDismissableLayer";
import { ADMIN_NAV_CATEGORIES, resolveAdminActiveNav } from "@/lib/navigation";
import type { AdminNavCategoryKey } from "@/types/navigation";

interface AdminSubSidebarProps {
  /** Category shown. `null` = closed. */
  categoryKey: AdminNavCategoryKey | null;
  onClose: () => void;
  /** Inside regions besides the sub-sidebar itself (the rail). */
  insideRefs?: ReadonlyArray<RefObject<HTMLElement | null>>;
}

/**
 * Admin counterpart of `EditorialSubSidebar`: a 220px panel that slides out
 * of the rail with the links of one category. Escape, a click outside or a
 * click on a link closes it.
 */
export function AdminSubSidebar({ categoryKey, onClose, insideRefs }: AdminSubSidebarProps) {
  const t = useTranslations("admin");
  const pathname = usePathname();
  const { activeHref } = resolveAdminActiveNav(pathname);
  const category = ADMIN_NAV_CATEGORIES.find((entry) => entry.key === categoryKey) ?? null;
  const isOpen = category !== null;
  const asideRef = useRef<HTMLElement>(null);

  useDismissableLayer(asideRef, { open: isOpen, onDismiss: onClose, insideRefs });

  const label = category ? t(category.labelKey) : "";
  const navAriaLabel = category ? t("nav.subSidebarAriaLabel", { category: label }) : undefined;

  return (
    <aside
      ref={asideRef}
      aria-label={navAriaLabel}
      aria-hidden={!isOpen}
      data-category={category?.key}
      className={`h-full overflow-hidden border-r bg-gray-50 transition-[width,border-color] duration-250 dark:bg-gray-900 ${
        isOpen ? "w-[220px] border-gray-200 dark:border-gray-700" : "w-0 border-transparent"
      }`}
    >
      {category && (
        <div className="flex h-full w-[220px] flex-col overflow-y-auto">
          <header className="flex h-14 shrink-0 items-center justify-between border-b border-gray-200 pr-4 pl-5 dark:border-gray-700">
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">{label}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("nav.closeSubSidebar")}
              className="grid size-7 place-items-center rounded-md text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <Icon icon="lucide:x" className="size-4" />
            </button>
          </header>

          <nav aria-label={navAriaLabel} className="flex flex-col gap-0.5 px-3 py-4">
            {category.items.map((item) => {
              const isActive = item.href === activeHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={onClose}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? "bg-palette-primary-500/15 text-palette-primary-600 dark:text-palette-primary-400 font-medium"
                      : "text-gray-600 hover:bg-gray-200/70 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white"
                  }`}
                >
                  <Icon icon={item.icon} className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">{t(item.labelKey)}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </aside>
  );
}
