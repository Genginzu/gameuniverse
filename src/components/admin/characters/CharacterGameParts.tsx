"use client";

import { AppImage } from "@/components/ui/app-image";
import { useState } from "react";
import { useLocale } from "next-intl";
import { Checkbox } from "@/components/ui/checkbox";
import { useAdminPickerSearch } from "@/hooks/useAdminPickerSearch";
import type { AvailableGame } from "@/types/admin-characters";
import { Icon } from "@iconify/react";
import { CharacterFormSearchPicker } from "./CharacterFormSearchPicker";

const PICKER_RESULTS = 20;

/** Row for an already-assigned game */
export function AssignedGameRow({
  game,
  isPrimary,
  onTogglePrimary,
  onRemove,
  t,
}: {
  game: AvailableGame;
  isPrimary: boolean;
  onTogglePrimary: () => void;
  onRemove: () => void;
  t: (key: string) => string;
}) {
  return (
    <div className="border-primary/20 bg-primary/5 dark:bg-primary/10 flex items-center justify-between rounded-xl border px-4 py-3">
      <div className="flex items-center gap-3">
        {game.coverImage && (
          <AppImage
            src={game.coverImage}
            alt={game.title}
            width={32}
            height={40}
            className="h-10 w-8 rounded border border-gray-200 object-cover dark:border-gray-700"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
        )}
        <span className="text-sm font-semibold text-gray-900 dark:text-white">{game.title}</span>
      </div>
      <div className="flex items-center gap-4">
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-gray-300">
          <Checkbox
            checked={isPrimary}
            onCheckedChange={onTogglePrimary}
            aria-label={`${game.title} - ${t("primaryGame") ?? "Jeu principal"}`}
          />
          {t("primaryGame") ?? "Jeu principal"}
        </label>
        <button
          type="button"
          onClick={onRemove}
          className="ml-1 rounded-md p-1 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
          aria-label={`Remove ${game.title}`}
        >
          <Icon icon="fa:times" className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}


interface GameListResponse {
  games?: AvailableGame[];
}

/** Picker searching the whole catalogue server-side, from the global search threshold */
export function GameSearchPicker({
  excludeIds,
  onSelect,
  onClose,
  t,
}: {
  excludeIds: string[];
  onSelect: (game: AvailableGame) => void;
  onClose: () => void;
  t: (key: string) => string;
}) {
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const search = useAdminPickerSearch<GameListResponse, AvailableGame>(
    query,
    (q) =>
      `/api/admin/games?locale=${locale}&limit=${PICKER_RESULTS}&sort_by=title&sort_order=asc` +
      `&search=${encodeURIComponent(q)}`,
    (response) =>
      (response.games ?? []).map((g) => ({
        id: g.id,
        title: g.title,
        slug: g.slug,
        coverImage: g.coverImage ?? null,
      }))
  );
  const games = search.results.filter((g) => !excludeIds.includes(g.id));

  return (
    <CharacterFormSearchPicker
      title={t("addGame")}
      placeholder={t("searchGamePlaceholder")}
      listLabel={t("selectGame")}
      emptyLabel={t("noGameFound")}
      query={query}
      onQueryChange={setQuery}
      tooShort={search.tooShort}
      searching={search.searching}
      items={games.map((g) => ({ id: g.id, label: g.title, image: g.coverImage }))}
      imageClassName="h-8 w-6 rounded"
      onSelect={(id) => {
        const game = games.find((g) => g.id === id);
        if (game) onSelect(game);
      }}
      onClose={onClose}
      t={t}
    />
  );
}