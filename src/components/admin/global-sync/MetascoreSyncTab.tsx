"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import { useGlobalSync } from "@/hooks/useGlobalSync";
import type { MetascoreState } from "@/hooks/useGlobalMetascoreSync";
import { SyncTabLayout, StatBadge } from "./SyncTabLayout";
import { MetascoreEditDialog, type MetascoreEditTarget } from "./MetascoreEditDialog";

const VIEWS = ["to_metascore", "metascore_missing", "metascore_tbd"] as const;
const EMPTY_KEYS: Record<MetascoreView, string> = {
  to_metascore: "allDone",
  metascore_missing: "noneMissing",
  metascore_tbd: "noneTbd",
};
type MetascoreView = (typeof VIEWS)[number];

interface MetascoreSyncTabProps {
  syncState: MetascoreState;
  startMetascoreSync: () => void;
  stopMetascoreSync: () => void;
}

export function MetascoreSyncTab({
  syncState,
  startMetascoreSync,
  stopMetascoreSync,
}: MetascoreSyncTabProps) {
  const t = useTranslations("admin.globalSync.metascoreTab");
  const [view, setView] = useState<MetascoreView>("to_metascore");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [editTarget, setEditTarget] = useState<MetascoreEditTarget | null>(null);

  const { entries, total, totalPages, isLoading, refresh } = useGlobalSync(
    page,
    search,
    view,
    syncState
  );

  const handleSaved = () => {
    setEditTarget(null);
    void refresh();
  };

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1);
  };

  const handleViewChange = (next: MetascoreView) => {
    setView(next);
    setPage(1);
  };

  return (
    <>
      <SyncTabLayout
        linkToGame
        t={t}
        syncState={syncState}
        onStart={startMetascoreSync}
        onStop={stopMetascoreSync}
        startIcon="lucide:star"
        entries={entries}
        total={total}
        totalPages={totalPages}
        isLoading={isLoading}
        page={page}
        onPageChange={setPage}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        onSearch={handleSearch}
        searchPlaceholder={t("searchPlaceholder")}
        emptyKey={EMPTY_KEYS[view]}
        renderExtraStats={() =>
          syncState.totalNotFound > 0 ? (
            <StatBadge
              icon="lucide:circle-help"
              color="text-amber-500"
              label={t("notFound", { count: syncState.totalNotFound })}
            />
          ) : null
        }
        renderExtraErrors={() =>
          syncState.blocked ? <p className="mt-3 text-sm text-red-500">{t("blocked")}</p> : null
        }
        renderListHeader={() => <ViewSwitch view={view} onChange={handleViewChange} t={t} />}
        renderEntryAction={(entry) =>
          view !== "to_metascore" && entry.matched_game_id ? (
            <button
              type="button"
              onClick={() =>
                setEditTarget({
                  gameId: entry.matched_game_id ?? "",
                  name: entry.name,
                  tbd: view === "metascore_tbd",
                })
              }
              aria-label={t(view === "metascore_tbd" ? "editTbd" : "editGame")}
              className="text-palette-primary-500 hover:bg-palette-primary-500/10 flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-all duration-300"
            >
              <Icon icon="lucide:pencil" className="size-4" />
              <span className="hidden sm:inline">
                {t(view === "metascore_tbd" ? "editTbd" : "editGame")}
              </span>
            </button>
          ) : null
        }
      />
      <MetascoreEditDialog
        target={editTarget}
        onClose={() => setEditTarget(null)}
        onSaved={handleSaved}
      />
    </>
  );
}

function ViewSwitch({
  view,
  onChange,
  t,
}: {
  view: MetascoreView;
  onChange: (view: MetascoreView) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
      {VIEWS.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          className={`min-h-11 flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-all sm:flex-none ${
            view === option
              ? "bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-white"
              : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          }`}
        >
          {t(`views.${option}`)}
        </button>
      ))}
    </div>
  );
}
