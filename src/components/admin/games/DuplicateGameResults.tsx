"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { AppImage } from "@/components/ui/app-image";
import type { SearchResultItem } from "@/types/search";

interface DuplicateGameResultsProps {
  results: SearchResultItem[];
  searching: boolean;
  onSelect: (game: SearchResultItem) => void;
}

const resultKey = (game: SearchResultItem) =>
  game.source === "igdb" ? `igdb-${game.igdbId}` : game.id;

/** Local and IGDB games the creation form can be pre-filled from. */
export function DuplicateGameResults({ results, searching, onSelect }: DuplicateGameResultsProps) {
  const t = useTranslations("admin.games.duplicateDialog");

  if (results.length === 0) {
    return (
      <p className="rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-600 dark:border-slate-700 dark:text-gray-300">
        {searching ? t("searching") : t("noResults")}
      </p>
    );
  }

  return (
    <ul className="max-h-[55vh] divide-y divide-gray-200 overflow-y-auto overscroll-contain rounded-xl border border-gray-200 dark:divide-slate-700 dark:border-slate-700">
      {results.map((game) => (
        <li key={resultKey(game)}>
          <button
            type="button"
            onClick={() => onSelect(game)}
            className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left transition-all duration-300 hover:bg-gray-100/80 sm:gap-4 sm:px-4 sm:py-3 dark:hover:bg-slate-700/60"
          >
            <span className="relative block h-14 w-10 shrink-0 overflow-hidden rounded-md bg-gray-200 sm:h-20 sm:w-14 dark:bg-slate-700">
              {game.coverUrl ? (
                <AppImage src={game.coverUrl} alt="" fill sizes="56px" className="object-cover" />
              ) : (
                <Icon
                  icon="mdi:gamepad-variant-outline"
                  className="absolute inset-0 m-auto size-5 text-gray-400"
                  aria-hidden
                />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-gray-900 sm:text-base dark:text-white">
                {game.title}
              </span>
              <span className="block truncate text-sm text-gray-600 dark:text-gray-300">
                {[game.developer, game.releaseYear].filter(Boolean).join(" · ") || game.slug}
              </span>
            </span>
            <span
              className={
                game.source === "igdb"
                  ? "border-palette-primary-500/40 text-palette-primary-500 shrink-0 rounded-full border px-2 py-0.5 text-xs font-semibold"
                  : "shrink-0 rounded-full border border-gray-300 px-2 py-0.5 text-xs font-semibold text-gray-600 dark:border-slate-600 dark:text-gray-300"
              }
            >
              {game.source === "igdb" ? t("sourceIgdb") : t("sourceLocal")}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
