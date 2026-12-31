"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { ADMIN_NAV_CATEGORIES, resolveAdminActiveNav } from "@/lib/navigation";

interface AdminSidebarNavProps {
  onLinkClick: () => void;
}

export function AdminSidebarNav({ onLinkClick }: AdminSidebarNavProps) {
  const t = useTranslations("admin");
  const pathname = usePathname();

  const { activeHref } = resolveAdminActiveNav(pathname);

  const linkClasses = (path: string) =>
    `flex items-center rounded-xl px-3 py-2.5 text-sm font-medium min-h-[44px] ${
      path === activeHref
        ? "bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white"
        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-800 dark:hover:text-white"
    }`;

  return (
    <nav className="flex-1 space-y-4 overflow-y-auto p-4">
      {ADMIN_NAV_CATEGORIES.map((category) => (
        <div key={category.labelKey}>
          <p className="mb-1 px-3 text-xs font-semibold tracking-wider text-gray-400 uppercase dark:text-gray-500">
            {t(category.labelKey)}
          </p>
          <div className="space-y-1">
            {category.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                className={linkClasses(item.href)}
                onClick={onLinkClick}
              >
                <Icon icon={item.icon} className="mr-3 h-4 w-4" />
                {t(item.labelKey)}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}
