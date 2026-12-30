"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useGameLinkSearch } from "@/hooks/useGameLinkSearch";
import type { GameLinkCandidate } from "@/types/library-sync";
import { GameLinkResultRow } from "./GameLinkResultRow";

interface GameLinkDialogProps {
  open: boolean;
  /** Title pre-filled in the search box (the unmatched platform title). */
  initialQuery: string;
  onClose: () => void;
  /** Link the match to the chosen game (an IGDB game is imported locally if needed). */
  onSelect: (game: GameLinkCandidate) => Promise<void> | void;
}

const candidateKey = (g: GameLinkCandidate) => g.gameId ?? `igdb-${g.igdbId}`;

/**
 * Centered game-search dialog over the site games and IGDB, listing every
 * match ranked by closeness to the query. Pre-fills the platform title so the
 * admin just picks the right game.
 */
export function GameLinkDialog({ open, initialQuery, onClose, onSelect }: GameLinkDialogProps) {
  const t = useTranslations("admin.librarySync");
  const locale = useLocale();
  const [query, setQuery] = useState(initialQuery);
  const [linkingKey, setLinkingKey] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { results, searching, failed } = useGameLinkSearch(query, locale, open);

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setLinkingKey(null);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open, initialQuery]);

  const handleSelect = async (game: GameLinkCandidate) => {
    if (linkingKey !== null) return;
    setLinkingKey(candidateKey(game));
    try {
      await onSelect(game);
    } finally {
      setLinkingKey(null);
    }
  };

  const tooShort = query.trim().length < 2;
  let emptyMessage: string | null = null;
  if (tooShort) emptyMessage = t("searchHint");
  else if (failed) emptyMessage = t("searchFailed");
  else if (!searching && results.length === 0) emptyMessage = t("noGameResults");

  return (
    <Dialog open={open} onOpenChange={(v) => !v && linkingKey === null && onClose()}>
      <DialogContent className="top-[8%] max-w-xl translate-y-0 gap-4">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">{t("dialogTitle")}</DialogTitle>
        </DialogHeader>

        <div className="relative">
          <Icon
            icon={searching ? "lucide:loader-2" : "lucide:search"}
            className={`pointer-events-none absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2 text-gray-400 ${
              searching ? "animate-spin" : ""
            }`}
          />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchGame")}
            className="h-12 pl-10 text-base"
          />
        </div>

        <p className="text-xs text-gray-400">
          {t("igdbHint")}
          {!tooShort && !searching && results.length > 0 && (
            <> · {t("resultCount", { count: results.length })}</>
          )}
        </p>

        <div className="max-h-[55vh] overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-700">
          {emptyMessage ? (
            <p className="p-6 text-center text-sm text-gray-400">{emptyMessage}</p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-700">
              {results.map((g) => (
                <li key={candidateKey(g)}>
                  <GameLinkResultRow
                    game={g}
                    disabled={linkingKey !== null}
                    linking={linkingKey === candidateKey(g)}
                    onSelect={handleSelect}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
