"use client";

import { Icon } from "@iconify/react";
import { useLocale, useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { potentialPayout } from "@/lib/utils/predictionSummary";
import type { EsportPredictionStatus, EsportUserPrediction } from "@/types/esport";

const STATUS_CLASSES: Record<EsportPredictionStatus, string> = {
  pending: "bg-amber-400/20 text-amber-300",
  won: "bg-emerald-500/15 text-emerald-300",
  lost: "bg-red-500/15 text-red-300",
  cancelled: "bg-white/10 text-editorial-muted",
};

/** One prediction of the signed-in player: match, picked winner, stake and outcome. */
export function PredictionCard({ prediction: p }: { prediction: EsportUserPrediction }) {
  const t = useTranslations("esport.predictions");
  const locale = useLocale();

  return (
    <div className="border-editorial-line bg-editorial-2 rounded-2xl border p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-white sm:text-base">{p.matchName}</h3>
          <p className="text-editorial-muted mt-0.5 text-sm">
            {p.game} · {t("bet")}: <span className="text-white/85">{p.predictedWinnerName}</span>
          </p>
        </div>
        <Badge
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLASSES[p.status]}`}
        >
          {t(p.status)}
        </Badge>
      </div>
      <div className="text-editorial-muted mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="flex items-center gap-1">
          <Icon icon="mdi:coin" className="size-4 text-amber-400" aria-hidden />
          {p.amount} GU
        </span>
        {p.status === "pending" && (
          <span className="text-editorial-accent flex items-center gap-1 font-medium">
            <Icon icon="mdi:arrow-up" className="size-4" aria-hidden />
            {t("potentialPayout", { amount: potentialPayout(p.amount) })}
          </span>
        )}
        {p.payout > 0 && (
          <span className="flex items-center gap-1 font-medium text-emerald-300">
            <Icon icon="mdi:arrow-up" className="size-4" aria-hidden />+{p.payout} GU
          </span>
        )}
        <span>{new Date(p.createdAt).toLocaleDateString(locale)}</span>
      </div>
    </div>
  );
}
