"use client";

import { useTranslations } from "next-intl";

import { StatTile } from "@/components/esport/StatTile";
import type { EsportPredictionSummary } from "@/types/esport";

/** Four-tile recap of the signed-in player's predictions. */
export function PredictionsSummary({ summary }: { summary: EsportPredictionSummary }) {
  const t = useTranslations("esport.predictions.summary");
  const net = summary.netGain;

  return (
    <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
      <StatTile icon="mdi:timer-sand" label={t("pending")} value={summary.pending} tone="warning" />
      <StatTile icon="mdi:check-circle-outline" label={t("won")} value={summary.won} tone="positive" />
      <StatTile
        icon="mdi:target"
        label={t("accuracy")}
        value={summary.accuracyRate === null ? "—" : `${summary.accuracyRate}%`}
        tone="primary"
      />
      <StatTile
        icon="mdi:coin"
        label={t("net")}
        value={`${net > 0 ? "+" : ""}${net} GU`}
        tone={net > 0 ? "positive" : net < 0 ? "negative" : "neutral"}
      />
    </div>
  );
}
