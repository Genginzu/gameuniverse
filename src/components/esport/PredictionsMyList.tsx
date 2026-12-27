"use client";

import { useState } from "react";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { DashedEmptyState } from "@/components/shared/DashedEmptyState";
import { PredictionCard } from "@/components/esport/PredictionCard";
import type { EsportPredictionStatus, EsportUserPrediction } from "@/types/esport";

type StatusFilter = "all" | EsportPredictionStatus;

const FILTERS: StatusFilter[] = ["all", "pending", "won", "lost", "cancelled"];

/** "My predictions" tab: status filter, list, or an empty state pointing to the calendar. */
export function PredictionsMyList({ predictions }: { predictions: EsportUserPrediction[] }) {
  const t = useTranslations("esport.predictions");
  const [filter, setFilter] = useState<StatusFilter>("all");

  if (predictions.length === 0) {
    return (
      <DashedEmptyState
        icon="mdi:crystal-ball"
        title={t("noPredictions")}
        description={t("noPredictionsDescription")}
      >
        <Button asChild className="btn-filled">
          <Link href="/esport/calendar">
            <Icon icon="mdi:dice-multiple" className="mr-2 size-4" aria-hidden />
            {t("ctaBet")}
          </Link>
        </Button>
      </DashedEmptyState>
    );
  }

  const visible = filter === "all" ? predictions : predictions.filter((p) => p.status === filter);

  return (
    <div className="space-y-4">
      <div role="group" aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
        {FILTERS.map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors ${
              filter === key
                ? "border-editorial-accent bg-editorial-accent/15 text-white"
                : "border-editorial-line text-editorial-muted hover:text-white"
            }`}
          >
            {key === "all" ? t("filterAll") : t(key)}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <DashedEmptyState icon="mdi:filter-off-outline" title={t("noFilteredPredictions")} />
      ) : (
        <div className="space-y-3">
          {visible.map((p) => (
            <PredictionCard key={p.id} prediction={p} />
          ))}
        </div>
      )}
    </div>
  );
}
