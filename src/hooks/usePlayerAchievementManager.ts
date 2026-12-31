"use client";

import { useCallback, useState } from "react";
import useSWR from "swr";

import {
  playerAchievementsUrl,
  sendPlayerAchievementAction,
} from "@/lib/utils/playerAchievementAction";
import type { PlayerSearchResult, PlayerUnlockedAchievement } from "@/types/admin-achievements";

export interface UsePlayerAchievementManagerReturn {
  selectedPlayer: PlayerSearchResult | null;
  unlockedAchievements: PlayerUnlockedAchievement[];
  achievementsLoading: boolean;
  achievementsError: Error | undefined;
  selectPlayer: (player: PlayerSearchResult) => void;
  retry: () => void;
  assignAchievement: (achievementKey: string) => Promise<void>;
  revokeAchievement: (achievementKey: string) => Promise<void>;
}

/**
 * The selected player's achievements (SWR keyed by player id, so switching
 * players never shows another player's answer) and the assign/revoke actions.
 */
export function usePlayerAchievementManager(): UsePlayerAchievementManagerReturn {
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerSearchResult | null>(null);
  const key = selectedPlayer ? playerAchievementsUrl(selectedPlayer.id) : null;
  const { data, error, isLoading, mutate } = useSWR<{
    achievements: PlayerUnlockedAchievement[];
  }>(key);

  const runAction = useCallback(
    async (method: "POST" | "DELETE", achievementKey: string) => {
      if (!selectedPlayer) throw new Error("No player selected");
      try {
        await sendPlayerAchievementAction(method, selectedPlayer.id, achievementKey);
      } finally {
        await mutate();
      }
    },
    [selectedPlayer, mutate]
  );

  const assignAchievement = useCallback(
    (achievementKey: string) => runAction("POST", achievementKey),
    [runAction]
  );
  const revokeAchievement = useCallback(
    (achievementKey: string) => runAction("DELETE", achievementKey),
    [runAction]
  );
  const retry = useCallback(() => {
    void mutate();
  }, [mutate]);

  return {
    selectedPlayer,
    unlockedAchievements: data?.achievements ?? [],
    achievementsLoading: isLoading,
    achievementsError: error,
    selectPlayer: setSelectedPlayer,
    retry,
    assignAchievement,
    revokeAchievement,
  };
}
