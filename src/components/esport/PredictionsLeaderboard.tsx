"use client";

import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";

import { DashedEmptyState } from "@/components/shared/DashedEmptyState";
import type { EsportPredictionLeaderboardRow } from "@/types/esport";

const MEDAL_COLORS = ["text-amber-400", "text-editorial-muted", "text-amber-600"];

/** "Leaderboard" tab: ranking rule, then players ranked by net gain. */
export function PredictionsLeaderboard({ entries }: { entries: EsportPredictionLeaderboardRow[] }) {
  const t = useTranslations("esport.predictions");

  if (entries.length === 0) {
    return (
      <DashedEmptyState
        icon="mdi:podium"
        title={t("noLeaderboard")}
        description={t("noLeaderboardDescription")}
      />
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-editorial-muted flex items-center gap-2 text-sm">
        <Icon icon="mdi:information-outline" className="size-4 shrink-0" aria-hidden />
        {t("leaderboardHint")}
      </p>
      <ol className="space-y-2">
        {entries.map((entry, index) => (
          <li key={entry.playerId}>
            <LeaderboardRow entry={entry} rank={index + 1} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function LeaderboardRow({ entry, rank }: { entry: EsportPredictionLeaderboardRow; rank: number }) {
  const t = useTranslations("esport.predictions");
  const profit = entry.totalProfit;

  return (
    <div className="border-editorial-line bg-editorial-2 flex items-center gap-3 rounded-xl border p-3 sm:p-4">
      <div className="flex size-8 shrink-0 items-center justify-center">
        {rank <= 3 ? (
          <Icon icon="mdi:medal-outline" className={`size-6 ${MEDAL_COLORS[rank - 1]}`} />
        ) : (
          <span className="text-editorial-muted text-sm font-bold">#{rank}</span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{entry.playerName}</p>
        <p className="text-editorial-muted text-sm">
          {t("correctCount", {
            correct: entry.correctPredictions,
            total: entry.totalPredictions,
          })}
          {entry.accuracyRate !== null && ` (${entry.accuracyRate}%)`}
        </p>
      </div>
      <span className={`text-sm font-bold ${profit >= 0 ? "text-emerald-300" : "text-red-300"}`}>
        {profit >= 0 ? "+" : ""}
        {profit} GU
      </span>
    </div>
  );
}
