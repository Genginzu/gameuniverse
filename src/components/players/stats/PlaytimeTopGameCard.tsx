"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import type { PlaytimeGameEntry } from "@/types/dashboard-stats";
import { AppImage } from "@/components/ui/app-image";
import { formatLocalizedNumber } from "@/lib/utils/statsFormatters";

interface PlaytimeTopGameCardProps {
  topGame: PlaytimeGameEntry | null;
  averagePlayTimeHours: number | null;
  sharePercent: number | null;
  locale: string;
}

function TopGameCover({ game }: { game: PlaytimeGameEntry }) {
  if (!game.coverImage) {
    return (
      <div className="flex h-32 w-24 shrink-0 items-center justify-center rounded-lg bg-white/[0.06]">
        <Icon icon="lucide:gamepad-2" className="h-8 w-8 text-slate-500" />
      </div>
    );
  }
  return (
    <div className="h-32 w-24 shrink-0 overflow-hidden rounded-lg shadow-lg shadow-black/40">
      <AppImage
        src={game.coverImage}
        alt={game.title}
        width={96}
        height={128}
        className="h-full w-full object-cover"
      />
    </div>
  );
}

export function PlaytimeTopGameCard({
  topGame,
  averagePlayTimeHours,
  sharePercent,
  locale,
}: PlaytimeTopGameCardProps) {
  const t = useTranslations("playerStats");

  return (
    <div className="glass-card flex flex-col rounded-lg transition-all duration-300 md:flex-[2]">
      <div className="flex flex-1 items-center gap-4 p-5">
        {topGame ? (
          <>
            <TopGameCover game={topGame} />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-1.5">
                <Icon icon="lucide:trophy" className="text-neon-secondary h-4 w-4 shrink-0" />
                <p className="truncate text-sm text-gray-500 dark:text-slate-400">
                  {t("playtime.topGame")}
                </p>
              </div>
              <p className="line-clamp-2 text-lg font-semibold text-gray-900 dark:text-white">
                {topGame.title}
              </p>
              <p className="mt-1 text-3xl font-bold text-gray-900 dark:text-white">
                {formatLocalizedNumber(topGame.playTimeHours, locale)}
                <span className="ml-1 text-sm font-normal text-gray-500 dark:text-slate-400">
                  {t("playtime.hours")}
                </span>
              </p>
              {sharePercent !== null && (
                <div className="mt-3">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="from-palette-secondary-500 to-palette-primary-500 h-full rounded-full bg-linear-to-r"
                      style={{ width: `${sharePercent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-sm text-gray-500 dark:text-slate-400">
                    {t("playtime.topGameShare", { percent: sharePercent })}
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <Icon icon="lucide:gamepad-2" className="h-6 w-6 text-slate-500" />
            <p className="text-sm text-gray-500 dark:text-slate-400">—</p>
          </div>
        )}
      </div>
      <div className="border-editorial-line flex items-center gap-3 border-t px-5 py-3">
        <Icon icon="lucide:clock" className="text-neon-primary h-5 w-5 shrink-0" />
        <p className="min-w-0 flex-1 truncate text-sm text-gray-500 dark:text-slate-400">
          {t("playtime.averagePlayTime")}
        </p>
        <p className="shrink-0 text-base font-bold text-gray-900 dark:text-white">
          {averagePlayTimeHours !== null
            ? formatLocalizedNumber(averagePlayTimeHours, locale)
            : "—"}
          <span className="ml-1 text-sm font-normal text-gray-500 dark:text-slate-400">
            {t("playtime.hours")}
          </span>
        </p>
      </div>
    </div>
  );
}
