"use client";

import { useTranslations } from "next-intl";
import type { AdminUser } from "@/types/admin-auth";

const ADMIN_BADGE = "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
const CONTRIBUTOR_BADGE =
  "bg-palette-primary-100 text-palette-primary-800 dark:bg-palette-primary-900/30 dark:text-palette-primary-400";

export function AdminRoleBadge({ role }: { role: AdminUser["role"] }) {
  const t = useTranslations("admin");
  const colors = role === "admin" ? ADMIN_BADGE : CONTRIBUTOR_BADGE;
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${colors}`}>
      {t(`roles.${role}`)}
    </span>
  );
}
