"use client";

import { useState } from "react";
import useSWR from "swr";
import { useTranslations } from "next-intl";
import type { EsportTeamDetail } from "@/lib/services/esportTeamService";
import type { PlayerMatchesPage } from "@/lib/services/esportPlayerMatchesService";
import type { TeamStats } from "@/lib/services/esportTeamProfileService";
import { PlayerRecentMatches } from "./PlayerRecentMatches";
import { PlayerStats } from "./PlayerStats";
import { TeamDetailSkeleton } from "./TeamDetailSkeleton";
import { TeamHero } from "./TeamHero";
import { TeamRoster } from "./TeamRoster";
import { TeamFormerPlayers, TeamTitles } from "./TeamSideCards";

export interface EsportTeamDetailData {
  team: EsportTeamDetail;
}

interface EsportTeamDetailContentProps {
  teamId: string;
  initialData?: EsportTeamDetailData;
}

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const SWR_OPTIONS = { revalidateOnFocus: false } as const;

export function EsportTeamDetailContent({ teamId, initialData }: EsportTeamDetailContentProps) {
  const t = useTranslations("esport.teams");
  const [matchesPage, setMatchesPage] = useState(1);

  const { data, isLoading, error } = useSWR<EsportTeamDetailData>(
    `/api/esport/teams/${teamId}`,
    fetcher,
    { ...SWR_OPTIONS, fallbackData: initialData }
  );
  const { data: statsData, isLoading: statsLoading } = useSWR<{ stats: TeamStats }>(
    `/api/esport/teams/${teamId}/stats`,
    fetcher,
    SWR_OPTIONS
  );
  const { data: matchesData, isLoading: matchesLoading } = useSWR<PlayerMatchesPage>(
    `/api/esport/teams/${teamId}/matches?page=${matchesPage}`,
    fetcher,
    { ...SWR_OPTIONS, keepPreviousData: true }
  );

  if (isLoading) return <TeamDetailSkeleton />;
  if (error || !data?.team) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-editorial-muted">{t("loadError")}</p>
      </div>
    );
  }

  const team = data.team;
  const hasSideColumn = team.titles.length > 0 || team.formerPlayers.length > 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <TeamHero team={team} />
      <PlayerStats stats={statsData?.stats} isLoading={statsLoading} variant="team" />
      <TeamRoster players={team.players} />

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        {hasSideColumn && (
          <div className="space-y-6 lg:sticky lg:top-24 lg:col-span-2 lg:self-start">
            <TeamTitles titles={team.titles} />
            <TeamFormerPlayers players={team.formerPlayers} />
          </div>
        )}
        <div className={hasSideColumn ? "lg:col-span-3" : "lg:col-span-5"}>
          <PlayerRecentMatches
            matches={matchesData?.matches ?? []}
            total={matchesData?.total ?? 0}
            page={matchesPage}
            limit={matchesData?.limit ?? 10}
            onPageChange={setMatchesPage}
            isLoading={matchesLoading}
          />
        </div>
      </div>
    </div>
  );
}
