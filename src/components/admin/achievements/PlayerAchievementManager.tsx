"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { Input } from "@/components/ui/input";
import { useAdminPlayerSearch } from "@/hooks/useAdminPlayerSearch";
import { usePlayerAchievementManager } from "@/hooks/usePlayerAchievementManager";
import type { PlayerSearchResult } from "@/types/admin-achievements";
import { PlayerSearchResults } from "./PlayerSearchResults";
import { SelectedPlayerAchievements } from "./SelectedPlayerAchievements";

export function PlayerAchievementManager() {
  const t = useTranslations("adminAchievements.playerManager");
  const [searchInput, setSearchInput] = useState("");
  const search = useAdminPlayerSearch(searchInput);
  const manager = usePlayerAchievementManager();

  const handleSelectPlayer = (player: PlayerSearchResult) => {
    manager.selectPlayer(player);
    setSearchInput("");
  };

  return (
    <div className="space-y-6">
      <div className="glass-card rounded-xl p-6">
        <h2 className="mb-4 text-lg font-semibold text-gray-900 dark:text-white">
          {t("searchPlayer")}
        </h2>
        <div className="relative">
          <Icon
            icon="fa:search"
            className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-gray-400"
          />
          <Input
            type="text"
            placeholder={t("searchPlayerPlaceholder")}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="pl-10 text-base"
            aria-label={t("searchPlayerPlaceholder")}
          />
        </div>
        <PlayerSearchResults
          players={search.players}
          searchLoading={search.isLoading}
          hasQuery={!!searchInput.trim()}
          hasError={!!search.error}
          onSelect={handleSelectPlayer}
        />
      </div>

      {manager.selectedPlayer && (
        <SelectedPlayerAchievements key={manager.selectedPlayer.id} manager={manager} />
      )}
    </div>
  );
}
