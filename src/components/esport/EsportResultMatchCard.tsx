"use client";

import { useLocale } from "next-intl";
import { Icon } from "@iconify/react";
import { AppImage } from "@/components/ui/app-image";
import type { EsportResultMatch as ResultMatch } from "@/types/esport";

type ResultTeam = ResultMatch["opponents"][number];

export function MatchCard({ match }: { match: ResultMatch }) {
  const locale = useLocale();
  const [teamA, teamB] = match.opponents;
  const time = match.beginAt
    ? new Date(match.beginAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <article className="border-editorial-line bg-editorial-2 hover:border-editorial-accent/50 rounded-2xl border p-4 transition-colors">
      <header
        className="text-editorial-muted mb-3 flex items-center justify-between gap-2 text-xs"
        title={match.tournament}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          <Icon icon="mdi:gamepad-variant" className="size-3.5 shrink-0" />
          <span className="truncate">
            <span className="font-semibold text-white/85">{match.game}</span> · {match.league}
          </span>
        </span>
        {time && <span className="shrink-0 tabular-nums">{time}</span>}
      </header>

      {teamA && teamB ? (
        <FaceOff teamA={teamA} teamB={teamB} />
      ) : (
        <p className="text-editorial-muted py-4 text-center text-sm">{match.name}</p>
      )}
    </article>
  );
}

function FaceOff({ teamA, teamB }: { teamA: ResultTeam; teamB: ResultTeam }) {
  const aWins = teamA.score > teamB.score;
  const bWins = teamB.score > teamA.score;

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
      <TeamColumn team={teamA} dimmed={bWins} />
      <div className="font-display flex items-center gap-2 text-2xl font-bold tabular-nums">
        <span className={bWins ? "text-editorial-muted" : "text-white"}>{teamA.score}</span>
        <span className="text-editorial-muted text-base">-</span>
        <span className={aWins ? "text-editorial-muted" : "text-white"}>{teamB.score}</span>
      </div>
      <TeamColumn team={teamB} dimmed={aWins} />
    </div>
  );
}

function TeamColumn({ team, dimmed }: { team: ResultTeam; dimmed: boolean }) {
  return (
    <div
      className={`flex min-w-0 flex-col items-center gap-1.5 text-center transition-opacity ${dimmed ? "opacity-50" : ""}`}
    >
      <div className="flex size-12 items-center justify-center overflow-hidden rounded-xl bg-white/[0.06] p-1.5">
        {team.imageUrl ? (
          <AppImage
            src={team.imageUrl}
            alt=""
            width={48}
            height={48}
            className="size-full object-contain"
          />
        ) : (
          <Icon icon="mdi:account-group" className="text-editorial-muted size-5" />
        )}
      </div>
      <span className="w-full truncate text-sm font-semibold text-white">{team.name}</span>
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="border-editorial-line bg-editorial-2 rounded-2xl border p-4">
          <div className="mb-3 h-3 w-1/2 animate-pulse rounded bg-white/[0.06]" />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
            <div className="mx-auto size-12 animate-pulse rounded-xl bg-white/[0.06]" />
            <div className="h-6 w-12 animate-pulse rounded bg-white/[0.06]" />
            <div className="mx-auto size-12 animate-pulse rounded-xl bg-white/[0.06]" />
          </div>
        </div>
      ))}
    </div>
  );
}
