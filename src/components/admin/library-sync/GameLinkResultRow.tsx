"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import { AppImage } from "@/components/ui/app-image";
import type { GameLinkCandidate } from "@/types/library-sync";

interface GameLinkResultRowProps {
  game: GameLinkCandidate;
  disabled: boolean;
  linking: boolean;
  onSelect: (game: GameLinkCandidate) => void;
}

/** One selectable game of the link dialog, tagged with its source (site or IGDB). */
export function GameLinkResultRow({ game, disabled, linking, onSelect }: GameLinkResultRowProps) {
  const t = useTranslations("admin.librarySync");
  const isLocal = game.source === "local";
  const meta = [game.developer, game.releaseYear].filter(Boolean).join(" · ") || game.slug;

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(game)}
      className="flex w-full items-center gap-3 bg-white px-4 py-3 text-left hover:bg-gray-50 disabled:opacity-50 dark:bg-gray-800 dark:hover:bg-gray-700"
    >
      {game.coverUrl ? (
        <AppImage
          src={game.coverUrl}
          alt=""
          width={64}
          height={96}
          className="h-24 w-16 shrink-0 rounded-md border border-gray-200 object-cover dark:border-gray-600"
        />
      ) : (
        <span className="grid h-24 w-16 shrink-0 place-items-center rounded-md border border-gray-200 bg-gray-100 dark:border-gray-600 dark:bg-gray-700">
          <Icon icon="lucide:gamepad-2" className="h-6 w-6 text-gray-400" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-gray-900 dark:text-white">
          {game.name}
        </span>
        <span className="block truncate text-xs text-gray-400">{meta}</span>
      </span>
      <span
        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
          isLocal
            ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
            : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
        }`}
      >
        {isLocal ? t("sourceLocal") : t("sourceIgdb")}
      </span>
      {linking && (
        <Icon icon="lucide:loader-2" className="h-5 w-5 shrink-0 animate-spin text-gray-400" />
      )}
    </button>
  );
}
