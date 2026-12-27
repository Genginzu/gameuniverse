"use client";

import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LazyImage } from "@/components/ui/lazy-image";
import { countryCodeToFlag, getGameIcon, getRoleBadgeClasses } from "@/lib/utils/esport-utils";
import type { EsportTeamFormResult } from "@/types/esport";
import { TeamRecentForm } from "./EsportTeamCardStats";

export interface EsportPlayerCardData {
  id: number;
  name: string;
  firstName: string | null;
  lastName: string | null;
  nationality: string | null;
  imageUrl: string | null;
  role: string | null;
  teamName: string | null;
  teamImageUrl: string | null;
  game: string | null;
  teamForm: EsportTeamFormResult[];
}

const BADGE = "bg-editorial-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-white/90";

function PlayerBadges({ player }: { player: EsportPlayerCardData }) {
  const flag = countryCodeToFlag(player.nationality);
  return (
    <div className="flex min-h-12 w-full items-start justify-between gap-2 p-3">
      {player.game ? (
        <span className={`${BADGE} min-w-0`}>
          <Icon icon={getGameIcon(player.game)} className="h-3 w-3 shrink-0" />
          <span className="truncate">{player.game}</span>
        </span>
      ) : (
        <span />
      )}
      {player.nationality && (
        <span className={`${BADGE} shrink-0`} title={player.nationality}>
          {flag ?? <Icon icon="mdi:map-marker" className="h-3 w-3" />}
          <span className="uppercase">{player.nationality}</span>
        </span>
      )}
    </div>
  );
}

function PlayerPhoto({ player }: { player: EsportPlayerCardData }) {
  return (
    <div className="border-editorial-line bg-editorial-3 group-hover:border-editorial-accent/60 relative h-20 w-20 overflow-hidden rounded-full border-2 transition-colors duration-300">
      {player.imageUrl ? (
        <LazyImage src={player.imageUrl} alt={player.name} fill className="object-cover" sizes="80px" />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Icon icon="mdi:account" className="text-editorial-muted h-10 w-10" />
        </div>
      )}
    </div>
  );
}

function PlayerTeam({ player }: { player: EsportPlayerCardData }) {
  const t = useTranslations("esport.players");
  return (
    <div className="flex min-w-0 items-center gap-2">
      <div className="bg-editorial-3 relative h-7 w-7 shrink-0 overflow-hidden rounded-lg">
        {player.teamImageUrl ? (
          <LazyImage src={player.teamImageUrl} alt="" fill className="object-contain p-0.5" sizes="28px" />
        ) : (
          <Icon icon="mdi:shield-outline" className="text-editorial-muted m-1.5 h-4 w-4" />
        )}
      </div>
      <span className={`truncate text-xs font-medium ${player.teamName ? "text-white/90" : "text-editorial-muted italic"}`}>
        {player.teamName ?? t("noTeam")}
      </span>
    </div>
  );
}

/**
 * Card of the esport players grid: game and country badges, photo, gamer tag,
 * real name, role, current team and the team's latest results.
 */
export function EsportPlayerCard({ player }: { player: EsportPlayerCardData }) {
  const realName = [player.firstName, player.lastName].filter(Boolean).join(" ");

  return (
    <Link href={`/esport/players/${player.id}`} className="block h-full">
      <article className="border-editorial-line bg-editorial-2 hover:border-editorial-accent/50 group flex h-full flex-col overflow-hidden rounded-2xl border transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-black/30">
        <PlayerBadges player={player} />
        <div className="flex flex-1 flex-col items-center px-4 pb-4 text-center">
          <PlayerPhoto player={player} />
          <h3 className="group-hover:text-editorial-accent mt-3 line-clamp-1 w-full text-base font-bold text-white transition-colors">
            {player.name}
          </h3>
          {realName && (
            <p className="text-editorial-muted mt-0.5 line-clamp-1 w-full text-xs">{realName}</p>
          )}
          {player.role && (
            <span
              className={`mt-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getRoleBadgeClasses(player.role)}`}
            >
              {player.role}
            </span>
          )}
          <div className="border-editorial-line mt-4 flex w-full flex-1 flex-col justify-end gap-3 border-t pt-3">
            <PlayerTeam player={player} />
            {player.teamName && <TeamRecentForm results={player.teamForm} />}
          </div>
        </div>
      </article>
    </Link>
  );
}
