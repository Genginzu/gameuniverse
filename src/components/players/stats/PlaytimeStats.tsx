"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import type { PlaytimeData } from "@/types/dashboard-stats";
import { StatsEmptyState } from "@/components/players/stats/StatsEmptyState";
import { StatsSectionTitle } from "@/components/players/stats/StatsSectionTitle";
import { TopGamesPlaytime } from "@/components/players/stats/TopGamesPlaytime";
import { PlaytimeTopGameCard } from "@/components/players/stats/PlaytimeTopGameCard";

interface PlaytimeStatsProps {
  playtime: PlaytimeData;
  locale: string;
}

function computeTopGameShare(playtime: PlaytimeData): number | null {
  if (!playtime.topGame || playtime.topGames.length < 2) return null;
  const totalHours = playtime.topGames.reduce((sum, game) => sum + game.playTimeHours, 0);
  if (totalHours <= 0) return null;
  return Math.round((playtime.topGame.playTimeHours / totalHours) * 100);
}

export function PlaytimeStats({ playtime, locale }: PlaytimeStatsProps) {
  const t = useTranslations("playerStats");

  const isEmpty = playtime.averagePlayTimeHours === null && playtime.topGame === null;

  if (isEmpty) {
    return (
      <section>
        <StatsSectionTitle>{t("playtime.title")}</StatsSectionTitle>
        <StatsEmptyState
          icon={<Icon icon="lucide:clock" className="h-8 w-8" />}
          message={t("playtime.empty")}
        />
      </section>
    );
  }

  const topGameId = playtime.topGame?.id;
  const runnersUp = playtime.topGames.filter((game) => game.id !== topGameId);

  return (
    <section>
      <StatsSectionTitle>{t("playtime.title")}</StatsSectionTitle>
      <div className="flex flex-col gap-4 md:flex-row">
        <PlaytimeTopGameCard
          topGame={playtime.topGame}
          averagePlayTimeHours={playtime.averagePlayTimeHours}
          sharePercent={computeTopGameShare(playtime)}
          locale={locale}
        />
        {runnersUp.length > 0 && (
          <TopGamesPlaytime
            games={runnersUp}
            locale={locale}
            title={t("playtime.runnersUp")}
            startRank={playtime.topGame ? 2 : 1}
            referenceHours={playtime.topGame?.playTimeHours}
          />
        )}
      </div>
    </section>
  );
}
