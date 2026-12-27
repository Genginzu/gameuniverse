"use client";

import { useState } from "react";
import useSWR from "swr";
import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useWallet } from "@/hooks/useWallet";
import { Button } from "@/components/ui/button";
import { DashedEmptyState } from "@/components/shared/DashedEmptyState";
import { EsportHowItWorks } from "@/components/esport/EsportHowItWorks";
import { PredictionsHero } from "@/components/esport/PredictionsHero";
import { PredictionsSummary } from "@/components/esport/PredictionsSummary";
import { PredictionsMyList } from "@/components/esport/PredictionsMyList";
import { PredictionsLeaderboard } from "@/components/esport/PredictionsLeaderboard";
import { summarizePredictions } from "@/lib/utils/predictionSummary";
import type { EsportPredictionLeaderboardRow, EsportUserPrediction } from "@/types/esport";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const STEPS = [
  { key: "pick", icon: "mdi:calendar-search" },
  { key: "bet", icon: "mdi:dice-multiple" },
  { key: "win", icon: "mdi:trophy-outline" },
] as const;

type Tab = "my" | "leaderboard";

export function EsportPredictionsContent() {
  const t = useTranslations("esport.predictions");
  const { user, loading: authLoading } = useAuth();
  const { wallet } = useWallet();
  const [tab, setTab] = useState<Tab>("my");

  const { data: myData, isLoading: myLoading } = useSWR<{ predictions?: EsportUserPrediction[] }>(
    user ? "/api/esport/predictions" : null,
    fetcher,
    { revalidateOnFocus: false }
  );
  const { data: lbData, isLoading: lbLoading } = useSWR<{
    leaderboard?: EsportPredictionLeaderboardRow[];
  }>("/api/esport/predictions?view=leaderboard", fetcher, { revalidateOnFocus: false });

  const predictions = myData?.predictions ?? [];
  const showSummary = tab === "my" && user && predictions.length > 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <PredictionsHero balance={user ? (wallet?.balance ?? null) : null} />

      <EsportHowItWorks
        kicker={t("howItWorks.kicker")}
        footnote={t("coinsHint")}
        steps={STEPS.map(({ key, icon }) => ({
          icon,
          title: t(`howItWorks.${key}.title`),
          description: t(`howItWorks.${key}.description`),
        }))}
      />

      <div className="mb-6 flex gap-2">
        {(["my", "leaderboard"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-medium transition-all ${
              tab === key
                ? "btn-filled"
                : "border-editorial-line bg-editorial-2 text-editorial-muted hover:bg-editorial-3 border"
            }`}
          >
            {t(key === "my" ? "myPredictions" : "leaderboardTab")}
          </button>
        ))}
      </div>

      {showSummary && <PredictionsSummary summary={summarizePredictions(predictions)} />}

      {tab === "leaderboard" ? (
        lbLoading ? (
          <PredictionsSkeleton />
        ) : (
          <PredictionsLeaderboard entries={lbData?.leaderboard ?? []} />
        )
      ) : authLoading || (user && myLoading) ? (
        <PredictionsSkeleton />
      ) : !user ? (
        <PredictionsAuthRequired />
      ) : (
        <PredictionsMyList predictions={predictions} />
      )}
    </div>
  );
}

function PredictionsAuthRequired() {
  const t = useTranslations("esport.predictions.authRequired");
  return (
    <DashedEmptyState icon="lucide:lock" title={t("title")} description={t("description")}>
      <Button asChild className="btn-filled">
        <Link href="/auth">
          <Icon icon="lucide:log-in" className="mr-2 size-4" aria-hidden />
          {t("signIn")}
        </Link>
      </Button>
    </DashedEmptyState>
  );
}

function PredictionsSkeleton() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="border-editorial-line bg-editorial-2 rounded-2xl border p-5">
          <div className="mb-2 h-5 w-3/4 animate-pulse rounded bg-white/[0.06]" />
          <div className="mb-3 h-3 w-1/2 animate-pulse rounded bg-white/[0.06]" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-white/[0.06]" />
        </div>
      ))}
    </div>
  );
}
