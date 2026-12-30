"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useAdminGameSearch } from "@/hooks/useAdminGameSearch";
import { useRouter } from "@/i18n/navigation";
import type { SearchResultItem } from "@/types/search";
import { DuplicateGameResults } from "./DuplicateGameResults";

interface DuplicateGameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Creation form URL pre-filled from a local game or an IGDB game. */
export function duplicateGameHref(game: SearchResultItem): string {
  return game.source === "igdb"
    ? `/admin/games/new?igdb=${game.igdbId}`
    : `/admin/games/new?duplicate=${game.id}`;
}

/** Picks the game (local catalogue or IGDB) whose data pre-fills a new game. */
export function DuplicateGameDialog({ open, onOpenChange }: DuplicateGameDialogProps) {
  const t = useTranslations("admin.games.duplicateDialog");
  const locale = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { results, searching } = useAdminGameSearch(query, locale);
  const hasQuery = query.trim().length >= 2;

  const handleSelect = (game: SearchResultItem) => {
    onOpenChange(false);
    router.push(duplicateGameHref(game));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[8%] max-h-[90vh] w-[95vw] translate-y-0 gap-4 sm:max-w-2xl lg:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">{t("title")}</DialogTitle>
          <DialogDescription className="text-gray-600 dark:text-gray-300">
            {t("description")}
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Icon
            icon="mdi:magnify"
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-400"
            aria-hidden
          />
          <Input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="h-12 pr-10 pl-10 text-base"
            autoComplete="off"
          />
          {searching && (
            <span className="absolute top-1/2 right-3 -translate-y-1/2">
              <LoadingSpinner size="sm" />
            </span>
          )}
        </div>

        {hasQuery ? (
          <DuplicateGameResults results={results} searching={searching} onSelect={handleSelect} />
        ) : (
          <p className="rounded-xl border border-gray-200 p-6 text-center text-sm text-gray-600 dark:border-slate-700 dark:text-gray-300">
            {t("searchHint")}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
