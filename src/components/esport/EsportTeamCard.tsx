"use client";

import { Icon } from "@iconify/react";
import { Link } from "@/i18n/navigation";
import { LazyImage } from "@/components/ui/lazy-image";
import { countryCodeToFlag, getGameIcon } from "@/lib/utils/esport-utils";
import type { EsportTeamListItem } from "@/types/esport";
import { TeamRecentForm, TeamRosterPreview } from "./EsportTeamCardStats";

function TeamBadges({ team }: { team: EsportTeamListItem }) {
  const flag = countryCodeToFlag(team.location);

  return (
    <div className="flex min-h-12 items-start justify-between gap-2 p-3">
      {team.game ? (
        <span className="bg-editorial-3 inline-flex min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white/90">
          <Icon icon={getGameIcon(team.game)} className="h-3 w-3 shrink-0" />
          <span className="truncate">{team.game}</span>
        </span>
      ) : (
        <span />
      )}
      {team.location && (
        <span
          className="bg-editorial-3 inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white/90"
          title={team.location}
        >
          {flag ?? <Icon icon="mdi:map-marker" className="h-3 w-3" />}
          <span className="uppercase">{team.location}</span>
        </span>
      )}
    </div>
  );
}

function TeamLogo({ team }: { team: EsportTeamListItem }) {
  return (
    <div className="border-editorial-line bg-editorial-3 group-hover:border-editorial-accent/60 relative h-20 w-20 overflow-hidden rounded-2xl border-2 transition-colors duration-300">
      {team.imageUrl ? (
        <LazyImage
          src={team.imageUrl}
          alt={team.name}
          fill
          className="object-contain p-2"
          sizes="80px"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Icon icon="mdi:shield-account" className="text-editorial-muted h-10 w-10" />
        </div>
      )}
    </div>
  );
}

/**
 * Card of the esport teams grid: game and country badges, team identity,
 * roster preview and the latest match results.
 */
export function EsportTeamCard({ team }: { team: EsportTeamListItem }) {
  return (
    <Link href={`/esport/teams/${team.id}`} className="block h-full">
      <article className="border-editorial-line bg-editorial-2 hover:border-editorial-accent/50 group relative flex h-full flex-col overflow-hidden rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/30">
        <TeamBadges team={team} />
        <div className="relative flex flex-1 flex-col items-center px-4 pb-4 text-center">
          <TeamLogo team={team} />
          <h3 className="group-hover:text-editorial-accent mt-3 line-clamp-1 w-full text-base font-bold text-white transition-colors">
            {team.name}
          </h3>
          {team.acronym && team.acronym !== team.name && (
            <span className="text-editorial-muted mt-0.5 font-mono text-xs tracking-[0.2em] uppercase">
              {team.acronym}
            </span>
          )}
          <div className="border-editorial-line mt-4 flex w-full flex-1 flex-col justify-end gap-3 border-t pt-3">
            <TeamRosterPreview count={team.playerCount} players={team.rosterPreview} />
            <TeamRecentForm results={team.recentForm} />
          </div>
        </div>
      </article>
    </Link>
  );
}
