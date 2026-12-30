"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import { AppImage } from "@/components/ui/app-image";
import {
  GLOBAL_SYNC_STEPS,
  completedStepCount,
  isGlobalSyncEntryDone,
} from "@/lib/utils/globalSyncSteps";
import type { GlobalSyncEntry } from "@/types/global-sync";
import { SYNC_SURFACE } from "./globalSyncStyles";

const IGDB_IMAGE_BASE = "https://images.igdb.com/igdb/image/upload";

/** Overview card of one game: cover, overall status and the status of every sync step. */
export function GlobalSyncEntryCard({ entry }: { entry: GlobalSyncEntry }) {
  const t = useTranslations("admin.globalSync");
  const done = isGlobalSyncEntryDone(entry);
  const coverUrl = entry.cover_image_id
    ? `${IGDB_IMAGE_BASE}/t_cover_small/${entry.cover_image_id}.jpg`
    : null;

  return (
    <div className={`${SYNC_SURFACE} flex flex-col gap-3 p-4`}>
      <div className="flex items-center gap-3">
        <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-gray-200 dark:bg-gray-700">
          {coverUrl ? (
            <AppImage
              src={coverUrl}
              alt={entry.name}
              width={48}
              height={64}
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center">
              <Icon icon="fa:gamepad" className="size-4 text-gray-400" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{entry.name}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">IGDB #{entry.igdb_id}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            done
              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
              : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
          }`}
        >
          {done
            ? t("entryDone")
            : t("stepsProgress", {
                done: completedStepCount(entry),
                total: GLOBAL_SYNC_STEPS.length,
              })}
        </span>
      </div>

      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-3">
        {GLOBAL_SYNC_STEPS.map((step) => {
          const stepDone = entry[step.column] === true;
          return (
            <li key={step.key} className="flex min-w-0 items-center gap-1.5 text-xs">
              <Icon
                icon={stepDone ? "lucide:check-circle-2" : "lucide:circle"}
                className={`size-3.5 shrink-0 ${stepDone ? "text-green-500" : "text-gray-300 dark:text-gray-600"}`}
              />
              <span
                className={`truncate ${stepDone ? "text-gray-700 dark:text-gray-300" : "text-gray-400 dark:text-gray-500"}`}
              >
                {t(`tabs.${step.key}`)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
