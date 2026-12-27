"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import { EmptyState } from "@/components/shared/EmptyState";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useListingQuery } from "@/hooks/useListingQuery";
import { esportTeamsListing } from "@/lib/listing/resources/esport";
import type { EsportTeamListItem } from "@/types/esport";
import { EsportTeamCard } from "./EsportTeamCard";

export interface EsportTeamsData {
  teams: EsportTeamListItem[];
}

interface EsportTeamsContentProps {
  initialData?: EsportTeamsData;
}

export function EsportTeamsContent({ initialData }: EsportTeamsContentProps) {
  const t = useTranslations("esport.teams");
  const [search, setSearch] = useState("");
  const { setFilters, data, isLoading } = useListingQuery(esportTeamsListing, {
    fallbackData: initialData,
  });
  const applySearch = useDebouncedCallback((value: string) => setFilters({ search: value }), 300);

  const teams = data?.teams ?? [];

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    applySearch(e.target.value);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-md">
          <Icon
            icon="mdi:magnify"
            className="text-editorial-muted absolute top-1/2 left-3 h-5 w-5 -translate-y-1/2"
          />
          <input
            type="text"
            value={search}
            onChange={handleSearch}
            placeholder={t("searchPlaceholder")}
            className="border-editorial-line bg-editorial-2 placeholder:text-editorial-muted w-full rounded-xl border py-2.5 pr-4 pl-10 text-base text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgb(var(--accent-rgb,var(--neon-primary)))]"
          />
        </div>
        {teams.length > 0 && (
          <p className="text-editorial-muted text-sm font-medium">
            {t("totalTeams", { count: teams.length })}
          </p>
        )}
      </div>

      {isLoading && teams.length === 0 ? (
        <TeamsSkeleton />
      ) : teams.length === 0 ? (
        <EmptyState
          icon="mdi:account-group-outline"
          title={t("noTeams")}
          description={t("noTeamsDescription")}
        />
      ) : (
        <div className="xs:grid-cols-2 grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {teams.map((team) => (
            <EsportTeamCard key={team.id} team={team} />
          ))}
        </div>
      )}
    </div>
  );
}

function TeamsSkeleton() {
  return (
    <div className="xs:grid-cols-2 grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="border-editorial-line bg-editorial-2 flex flex-col overflow-hidden rounded-2xl border"
        >
          <div className="flex min-h-12 justify-between p-3">
            <div className="h-5 w-20 animate-pulse rounded-full bg-white/[0.06]" />
            <div className="h-5 w-10 animate-pulse rounded-full bg-white/[0.06]" />
          </div>
          <div className="flex flex-col items-center px-4 pb-4">
            <div className="h-20 w-20 animate-pulse rounded-2xl bg-white/[0.06]" />
            <div className="mt-3 h-4 w-24 animate-pulse rounded bg-white/[0.06]" />
            <div className="mt-1.5 h-3 w-10 animate-pulse rounded bg-white/[0.06]" />
            <div className="border-editorial-line mt-4 w-full space-y-3 border-t pt-3">
              <div className="h-7 animate-pulse rounded bg-white/[0.06]" />
              <div className="h-5 animate-pulse rounded bg-white/[0.06]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
