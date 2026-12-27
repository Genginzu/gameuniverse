"use client";

import { Icon } from "@iconify/react";
import { AppImage } from "@/components/ui/app-image";
import type { EsportCalendarMatch, EsportCalendarMatchTeam } from "@/types/esport";

type Side = "opponent1" | "opponent2" | null;

function resolveLeader(match: EsportCalendarMatch): Side {
  const { opponent1Score: score1, opponent2Score: score2 } = match;
  if (score1 === null || score2 === null || score1 === score2) return null;
  return score1 > score2 ? "opponent1" : "opponent2";
}

export function CalendarMatchFaceOff({ match }: { match: EsportCalendarMatch }) {
  const hasScore = match.opponent1Score !== null && match.opponent2Score !== null;
  const leader = resolveLeader(match);

  return (
    <div className="border-editorial-line bg-editorial-3 grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-2xl border px-3 py-5 sm:px-5">
      <TeamColumn team={match.opponent1} dimmed={leader === "opponent2"} />
      {hasScore ? (
        <div className="flex items-center gap-2 font-display text-3xl font-bold tabular-nums sm:text-4xl">
          <span className={leader === "opponent2" ? "text-editorial-muted" : "text-white"}>
            {match.opponent1Score}
          </span>
          <span className="text-editorial-muted text-xl">-</span>
          <span className={leader === "opponent1" ? "text-editorial-muted" : "text-white"}>
            {match.opponent2Score}
          </span>
        </div>
      ) : (
        <span className="text-editorial-muted font-display text-lg font-bold">VS</span>
      )}
      <TeamColumn team={match.opponent2} dimmed={leader === "opponent1"} />
    </div>
  );
}

function TeamColumn({ team, dimmed }: { team: EsportCalendarMatchTeam | null; dimmed: boolean }) {
  return (
    <div
      className={`flex min-w-0 flex-col items-center gap-2 text-center transition-opacity ${dimmed ? "opacity-50" : ""}`}
    >
      <div className="flex size-14 items-center justify-center overflow-hidden rounded-xl bg-white/[0.06] p-1.5 sm:size-16">
        {team?.image_url ? (
          <AppImage
            src={team.image_url}
            alt=""
            width={64}
            height={64}
            className="size-full object-contain"
          />
        ) : (
          <Icon icon="mdi:account-group" className="text-editorial-muted size-6" />
        )}
      </div>
      <span className="line-clamp-2 w-full text-sm font-bold break-words text-white">
        {team ? team.acronym || team.name : "TBD"}
      </span>
    </div>
  );
}
