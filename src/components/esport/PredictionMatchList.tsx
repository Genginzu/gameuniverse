"use client";

import { Icon } from "@iconify/react";
import { useLocale, useTranslations } from "next-intl";
import { AppImage } from "@/components/ui/app-image";
import { DayGroupHeader } from "@/components/esport/DayGroupHeader";
import { groupByDay } from "@/lib/utils/groupByDay";
import type { EsportPredictionMatch, EsportPredictionOpponent } from "@/types/esport";

interface PredictionMatchListProps {
  matches: EsportPredictionMatch[];
  onSelect: (match: EsportPredictionMatch) => void;
}

export function PredictionMatchList({ matches, onSelect }: PredictionMatchListProps) {
  const t = useTranslations("esport.calendar.prediction");
  const locale = useLocale();
  const groups = groupByDay(matches, locale, t("dateTbd"));

  return (
    <div className="space-y-4">
      <p className="text-editorial-muted text-sm">{t("selectMatch")}</p>
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {groups.map((group) => (
          <section key={group.key} className="space-y-2">
            <DayGroupHeader
              label={group.label}
              countLabel={t("matchCount", { count: group.items.length })}
            />
            <ul className="border-editorial-line divide-editorial-line divide-y overflow-hidden rounded-xl border">
              {group.items.map((match) => (
                <li key={match.id}>
                  <MatchRow match={match} locale={locale} onSelect={onSelect} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

interface MatchRowProps {
  match: EsportPredictionMatch;
  locale: string;
  onSelect: (match: EsportPredictionMatch) => void;
}

function MatchRow({ match, locale, onSelect }: MatchRowProps) {
  const [home, away] = match.opponents;
  const time = match.beginAt
    ? new Date(match.beginAt).toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "--:--";

  return (
    <button
      type="button"
      onClick={() => onSelect(match)}
      className="group bg-editorial-3/40 hover:bg-editorial-3 grid min-h-[56px] w-full grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2.5 transition-colors"
    >
      <TeamSide team={home} align="end" />
      <span className="group-hover:border-editorial-accent/50 border-editorial-line rounded-md border bg-white/[0.04] px-2 py-1 text-xs font-semibold text-white/85 tabular-nums">
        {time}
      </span>
      <TeamSide team={away} align="start" />
    </button>
  );
}

function TeamSide({ team, align }: { team?: EsportPredictionOpponent; align: "start" | "end" }) {
  const isEnd = align === "end";
  return (
    <div
      className={`flex min-w-0 items-center gap-2 ${isEnd ? "flex-row-reverse text-right" : ""}`}
    >
      <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/[0.06] p-1">
        {team?.imageUrl ? (
          <AppImage
            src={team.imageUrl}
            alt=""
            width={32}
            height={32}
            className="size-full object-contain"
          />
        ) : (
          <Icon icon="mdi:account-group" className="text-editorial-muted size-4" />
        )}
      </div>
      <span className="truncate text-sm font-medium text-white">{team?.name ?? "TBD"}</span>
    </div>
  );
}
