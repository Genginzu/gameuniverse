"use client";

import { useMemo } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { localizedAchievementName } from "@/lib/utils/playerAchievementAction";
import type { AdminAchievement, PlayerUnlockedAchievement } from "@/types/admin-achievements";

export interface PlayerAchievementListProps {
  achievements: AdminAchievement[];
  unlocked: PlayerUnlockedAchievement[];
  onAssign: (achievement: AdminAchievement) => void;
  onRevoke: (achievement: AdminAchievement) => void;
  isLoading: boolean;
}

export function PlayerAchievementList({
  achievements,
  unlocked,
  onAssign,
  onRevoke,
  isLoading,
}: PlayerAchievementListProps) {
  const t = useTranslations("adminAchievements");
  const locale = useLocale();
  const format = useFormatter();
  const unlockedAtByKey = useMemo(
    () => new Map(unlocked.map((entry) => [entry.key, entry.unlockedAt])),
    [unlocked]
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="md" />
      </div>
    );
  }

  if (achievements.length === 0) {
    return (
      <div className="glass-card rounded-xl p-8 text-center">
        <p className="text-gray-500 dark:text-gray-400">{t("playerManager.noAchievements")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {achievements.map((achievement) => {
        const unlockedAt = unlockedAtByKey.get(achievement.key);
        const isUnlocked = unlockedAt !== undefined;

        return (
          <div
            key={achievement.id}
            className={`glass-card flex items-center gap-4 rounded-xl p-4 transition-all duration-300 ${
              isUnlocked
                ? "border-emerald-500/30 bg-emerald-50/30 dark:border-emerald-500/20 dark:bg-emerald-900/10"
                : "opacity-60"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/50 text-lg dark:bg-slate-700/50">
              {achievement.icon}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium text-gray-900 dark:text-white">
                  {localizedAchievementName(achievement, locale)}
                </span>
                {isUnlocked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    <Icon icon="fa:unlock" className="h-2.5 w-2.5" />
                    {t("playerManager.unlocked")}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500 dark:bg-gray-700 dark:text-gray-400">
                    <Icon icon="fa:lock" className="h-2.5 w-2.5" />
                    {t("playerManager.locked")}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {t(`categories.${achievement.category}`)} · {t(`tiers.${achievement.tier}`)} ·{" "}
                {achievement.xpValue} XP
              </p>
              {unlockedAt && (
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  {t("playerManager.unlockedOn", {
                    date: format.dateTime(new Date(unlockedAt), { dateStyle: "medium" }),
                  })}
                </p>
              )}
            </div>

            {isUnlocked ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRevoke(achievement)}
                className="shrink-0 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
              >
                {t("playerManager.revoke")}
              </Button>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onAssign(achievement)}
                className="shrink-0"
              >
                {t("playerManager.assign")}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}
