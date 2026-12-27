"use client";

import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { LazyImage } from "@/components/ui/lazy-image";
import { countryCodeToFlag, getGameIcon } from "@/lib/utils/esport-utils";
import type { EsportTeamDetail } from "@/lib/services/esportTeamService";
import { TeamRecentForm } from "./EsportTeamCardStats";

function HeroPill({ icon, label }: { icon?: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
      {icon && <Icon icon={icon} className="h-3.5 w-3.5" />}
      {label}
    </span>
  );
}

function TeamLogo({ team }: { team: EsportTeamDetail }) {
  return (
    <div className="border-editorial-line bg-editorial-3 relative h-32 w-32 shrink-0 overflow-hidden rounded-3xl border-2 shadow-2xl shadow-black/40 sm:h-40 sm:w-40">
      {team.imageUrl ? (
        <LazyImage
          src={team.imageUrl}
          alt={team.name}
          fill
          className="object-contain p-4"
          sizes="160px"
          priority
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Icon icon="mdi:shield-account" className="text-editorial-muted h-20 w-20" />
        </div>
      )}
    </div>
  );
}

/**
 * Hero of the team detail page: logo, name, acronym, game, country,
 * roster size and the latest match results.
 */
export function TeamHero({ team }: { team: EsportTeamDetail }) {
  const t = useTranslations("esport.teams");
  const flag = countryCodeToFlag(team.location);

  return (
    <section className="border-editorial-line bg-editorial-2 rounded-3xl border p-6 sm:p-8">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:gap-8">
        <TeamLogo team={team} />
        <div className="w-full min-w-0 text-center sm:text-left">
          <h1 className="font-display text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
            {team.name}
          </h1>
          {team.acronym && team.acronym !== team.name && (
            <p className="text-editorial-muted mt-1 font-mono text-sm tracking-[0.2em] uppercase sm:text-base">
              {team.acronym}
            </p>
          )}

          <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
            {team.game && <HeroPill icon={getGameIcon(team.game)} label={team.game} />}
            {team.location && (
              <HeroPill
                icon={flag ? undefined : "mdi:earth"}
                label={flag ? `${flag} ${team.location}` : team.location}
              />
            )}
            <HeroPill
              icon="mdi:account-group"
              label={t("playerCount", { count: team.players.length })}
            />
          </div>

          {team.recentForm.length > 0 && (
            <div className="mt-5 sm:max-w-xs">
              <TeamRecentForm results={team.recentForm} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
