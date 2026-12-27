"use client";

import { Icon } from "@iconify/react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LazyImage } from "@/components/ui/lazy-image";
import type { EsportTeamFormerPlayer, EsportTeamTitle } from "@/types/esport";

const MONTH_YEAR = { month: "short", year: "numeric" } as const;

function SideCard({
  icon,
  title,
  children,
}: {
  icon: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-editorial-line bg-editorial-2 rounded-2xl border p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
        <Icon icon={icon} className="text-editorial-accent h-5 w-5" />
        {title}
      </h2>
      {children}
    </section>
  );
}

function Thumb({ src, alt, icon, round }: { src: string | null; alt: string; icon: string; round?: boolean }) {
  return (
    <div
      className={`bg-editorial-2 relative h-10 w-10 shrink-0 overflow-hidden ${round ? "rounded-full" : "rounded-lg"}`}
    >
      {src ? (
        <LazyImage src={src} alt={alt} fill className={round ? "object-cover" : "object-contain p-1"} sizes="40px" />
      ) : (
        <Icon icon={icon} className="text-editorial-muted m-2.5 h-5 w-5" />
      )}
    </div>
  );
}

/** Tournaments won by the team. Hidden when there is none. */
export function TeamTitles({ titles }: { titles: EsportTeamTitle[] }) {
  const t = useTranslations("esport.teams");
  const format = useFormatter();
  if (titles.length === 0) return null;

  return (
    <SideCard icon="mdi:trophy" title={t("titles", { count: titles.length })}>
      <ul className="space-y-2">
        {titles.map((title) => (
          <li key={title.id} className="bg-editorial-3 flex items-center gap-3 rounded-xl p-3">
            <Thumb src={title.leagueImageUrl} alt={title.leagueName ?? title.name} icon="mdi:trophy-variant" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {[title.leagueName, title.name].filter(Boolean).join(" · ")}
              </p>
              <p className="text-editorial-muted truncate text-xs">
                {[title.serieName, title.endAt && format.dateTime(new Date(title.endAt), MONTH_YEAR)]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {title.prizepool && (
              <span className="shrink-0 text-xs font-semibold text-amber-300">{title.prizepool}</span>
            )}
          </li>
        ))}
      </ul>
    </SideCard>
  );
}

/** Players who left the team, linking to their profile. Hidden when empty. */
export function TeamFormerPlayers({ players }: { players: EsportTeamFormerPlayer[] }) {
  const t = useTranslations("esport.teams");
  const format = useFormatter();
  if (players.length === 0) return null;

  return (
    <SideCard icon="mdi:account-arrow-right" title={t("formerPlayers")}>
      <ul className="space-y-2">
        {players.map((player) => (
          <li key={player.id}>
            <Link
              href={`/esport/players/${player.id}`}
              className="bg-editorial-3 hover:bg-editorial-3/70 flex items-center gap-3 rounded-xl p-3 transition-colors"
            >
              <Thumb src={player.imageUrl} alt={player.name} icon="mdi:account" round />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">{player.name}</p>
                <p className="text-editorial-muted truncate text-xs">
                  {format.dateTime(new Date(player.startedAt), MONTH_YEAR)} –{" "}
                  {format.dateTime(new Date(player.endedAt), MONTH_YEAR)}
                </p>
              </div>
              {player.role && (
                <span className="text-editorial-muted shrink-0 text-xs">{player.role}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </SideCard>
  );
}
