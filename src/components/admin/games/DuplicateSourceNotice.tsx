"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import type { GameDuplicateOrigin } from "@/types/admin-games";

interface DuplicateSourceNoticeProps {
  origin: GameDuplicateOrigin;
  title: string;
}

/** Reminds the admin which game pre-filled the form and what to change. */
export function DuplicateSourceNotice({ origin, title }: DuplicateSourceNoticeProps) {
  const t = useTranslations("admin.games.createPage");
  const source = origin.kind === "igdb" ? t("duplicateSourceIgdb") : t("duplicateSourceLocal");

  return (
    <div
      role="status"
      className="border-palette-primary-500/40 bg-palette-primary-500/10 mb-5 flex gap-3 rounded-xl border p-4 text-sm text-gray-800 dark:text-gray-100"
    >
      <Icon
        icon="mdi:content-copy"
        className="text-palette-primary-500 mt-0.5 size-5 shrink-0"
        aria-hidden
      />
      <div className="space-y-1">
        <p className="font-medium">{t("duplicateNotice", { title, source })}</p>
        <p className="text-gray-600 dark:text-gray-300">{t("duplicateHint")}</p>
        {origin.kind === "igdb" && (
          <p className="text-gray-600 dark:text-gray-300">{t("duplicateIgdbLimits")}</p>
        )}
      </div>
    </div>
  );
}
