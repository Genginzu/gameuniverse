"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { Button } from "@/components/ui/button";
import type { DownloadState } from "@/hooks/useGlobalDownload";
import { globalSyncYears } from "@/lib/utils/igdbReleaseYear";
import { SYNC_SURFACE } from "./globalSyncStyles";

const ALL_YEARS = "all";

interface GlobalDownloadCardProps {
  downloadState: DownloadState;
  startDownload: (year: number | null) => void;
  stopDownload: () => void;
}

/** IGDB catalogue download: pick one release year (or all of them), then one start button. */
export function GlobalDownloadCard({
  downloadState,
  startDownload,
  stopDownload,
}: GlobalDownloadCardProps) {
  const t = useTranslations("admin.globalSync");
  const years = useMemo(() => globalSyncYears(), []);
  const [selectedYear, setSelectedYear] = useState<string>(ALL_YEARS);
  const isDownloading = downloadState.isDownloading;

  const handleStart = () => startDownload(selectedYear === ALL_YEARS ? null : Number(selectedYear));

  return (
    <div className={`${SYNC_SURFACE} p-4 md:p-6`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="text-base font-semibold text-gray-900 sm:text-lg dark:text-white">
            {t("downloadTitle")}
          </h3>
          <p className="mt-1 text-xs text-gray-500 sm:text-sm dark:text-gray-400">
            {t("downloadDescription")}
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto">
          <label htmlFor="global-sync-year" className="sr-only">
            {t("yearLabel")}
          </label>
          <select
            id="global-sync-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            disabled={isDownloading}
            className="glass-input min-h-[44px] rounded-lg px-3 text-base sm:text-sm"
          >
            <option value={ALL_YEARS}>{t("allYears")}</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Button
              onClick={handleStart}
              disabled={isDownloading}
              className="min-h-[44px] flex-1 sm:flex-initial"
            >
              <Icon
                icon={isDownloading ? "svg-spinners:ring-resize" : "lucide:download"}
                className="mr-2 size-4"
              />
              {isDownloading ? t("downloading") : t("startDownload")}
            </Button>
            {isDownloading && (
              <Button variant="outline" onClick={stopDownload} className="min-h-[44px] shrink-0">
                <Icon icon="lucide:square" className="mr-2 size-4" />
                {t("stop")}
              </Button>
            )}
          </div>
        </div>
      </div>
      {isDownloading && (
        <div className="mt-4 space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
            <div className="from-cta-from to-cta-to h-full animate-pulse rounded-full bg-linear-to-r" />
          </div>
          <p className="text-xs text-gray-500 sm:text-sm dark:text-gray-400">
            {t("progress", { inserted: downloadState.totalInserted, lastId: downloadState.lastId })}
          </p>
        </div>
      )}
      {downloadState.error && <p className="mt-3 text-sm text-red-500">{downloadState.error}</p>}
      {!isDownloading && downloadState.totalInserted > 0 && (
        <p className="mt-3 text-sm text-green-600 dark:text-green-400">
          {t("downloadComplete", { count: downloadState.totalInserted })}
        </p>
      )}
    </div>
  );
}
