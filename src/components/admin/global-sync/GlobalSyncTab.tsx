"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useGlobalSync } from "@/hooks/useGlobalSync";
import type { DownloadState } from "@/hooks/useGlobalDownload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Icon } from "@iconify/react";
import { Pagination } from "@/components/shared/Pagination";
import { GlobalSyncEntryRow } from "./GlobalSyncEntryRow";
import { GlobalDownloadCard } from "./GlobalDownloadCard";

interface GlobalSyncTabProps {
  downloadState: DownloadState;
  startDownload: (year: number | null) => void;
  stopDownload: () => void;
}

export function GlobalSyncTab({ downloadState, startDownload, stopDownload }: GlobalSyncTabProps) {
  const t = useTranslations("admin.globalSync");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [filter, setFilter] = useState<"all" | "matched" | "unmatched">("all");

  const { entries, total, totalPages, isLoading } = useGlobalSync(page, search, filter);

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1);
  };
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <GlobalDownloadCard
        downloadState={downloadState}
        startDownload={startDownload}
        stopDownload={stopDownload}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 gap-2">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("searchPlaceholder")}
            className="text-base sm:text-sm"
          />
          <Button variant="outline" onClick={handleSearch} className="shrink-0">
            <Icon icon="fa:search" className="size-4" />
          </Button>
        </div>
        <div className="flex gap-2">
          {(["all", "matched", "unmatched"] as const).map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-2 text-xs font-medium transition-all sm:text-sm ${filter === f ? "from-cta-from to-cta-to bg-linear-to-r text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"}`}
            >
              {t(`filter.${f}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
        <span>{t("totalEntries", { count: total })}</span>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-xl p-8 text-center">
          <Icon icon="lucide:database" className="mb-3 size-10 text-gray-400" />
          <p className="text-sm text-gray-500 dark:text-gray-400">{t("noEntries")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <GlobalSyncEntryRow key={entry.id} entry={entry} t={t} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          totalCount={total}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
