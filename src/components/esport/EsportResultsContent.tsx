"use client";

import { useLocale, useTranslations } from "next-intl";
import { DayGroupHeader } from "@/components/esport/DayGroupHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { FilterChip } from "@/components/shared/FilterChip";
import { useEsportGameOptions } from "@/hooks/useEsportGameOptions";
import { useListingQuery } from "@/hooks/useListingQuery";
import { esportResultsListing } from "@/lib/listing/resources/esport";
import { groupByDay } from "@/lib/utils/groupByDay";
import type { EsportResultMatch } from "@/types/esport";
import { MatchCard, ResultsSkeleton } from "./EsportResultMatchCard";

export interface EsportResultsData {
  tournaments: unknown[];
  matches: EsportResultMatch[];
}

interface EsportResultsContentProps {
  initialData?: EsportResultsData;
}

export function EsportResultsContent({ initialData }: EsportResultsContentProps) {
  const t = useTranslations("esport.results");
  const locale = useLocale();
  const games = useEsportGameOptions("tournaments");
  const { filters, setFilters, data, isLoading } = useListingQuery(esportResultsListing, {
    fallbackData: initialData,
  });

  const selectedGame = filters.game;
  const matches = data?.matches ?? [];

  const handleGameFilter = (game: string) =>
    setFilters({ game: selectedGame === game ? null : game });

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      {games.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          {games.map((game) => (
            <FilterChip
              key={game}
              label={game}
              selected={selectedGame === game}
              onClick={() => handleGameFilter(game)}
            />
          ))}
        </div>
      )}

      {isLoading && matches.length === 0 ? (
        <ResultsSkeleton />
      ) : matches.length === 0 ? (
        <EmptyState
          icon="mdi:scoreboard"
          title={t("noResults")}
          description={t("noResultsDescription")}
        />
      ) : (
        <div className="space-y-6">
          {groupByDay(matches, locale, t("dateTbd")).map((group) => (
            <section key={group.key} className="space-y-3">
              <DayGroupHeader
                label={group.label}
                countLabel={t("matchCount", { count: group.items.length })}
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {group.items.map((match) => (
                  <MatchCard key={match.id} match={match} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
