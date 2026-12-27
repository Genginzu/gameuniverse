"use client";

import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LazyImage } from "@/components/ui/lazy-image";
import { countryCodeToFlag, getRoleBadgeClasses } from "@/lib/utils/esport-utils";
import type { EsportTeamDetail } from "@/lib/services/esportTeamService";

type RosterPlayer = EsportTeamDetail["players"][number];

function RosterCard({ player }: { player: RosterPlayer }) {
  const realName = [player.firstName, player.lastName].filter(Boolean).join(" ");
  const flag = countryCodeToFlag(player.nationality);

  return (
    <Link href={`/esport/players/${player.id}`} className="block h-full">
      <article className="border-editorial-line bg-editorial-3 hover:border-editorial-accent/50 group flex h-full flex-col items-center rounded-2xl border p-4 text-center transition-all duration-300 hover:-translate-y-1">
        <div className="relative">
          <div className="border-editorial-line bg-editorial-2 group-hover:border-editorial-accent/60 relative h-20 w-20 overflow-hidden rounded-full border-2 transition-colors duration-300">
            {player.imageUrl ? (
              <LazyImage
                src={player.imageUrl}
                alt={player.name}
                fill
                className="object-cover"
                sizes="80px"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <Icon icon="mdi:account" className="text-editorial-muted h-10 w-10" />
              </div>
            )}
          </div>
          {flag && (
            <span
              className="border-editorial-3 bg-editorial-2 absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 text-sm"
              title={player.nationality ?? undefined}
            >
              {flag}
            </span>
          )}
        </div>
        <h3 className="group-hover:text-editorial-accent mt-3 line-clamp-1 w-full text-sm font-bold text-white transition-colors">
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
      </article>
    </Link>
  );
}

/** Current roster of the team, each player linking to their profile. */
export function TeamRoster({ players }: { players: RosterPlayer[] }) {
  const t = useTranslations("esport.teams");
  if (players.length === 0) return null;

  return (
    <section className="border-editorial-line bg-editorial-2 mt-6 rounded-2xl border p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-white">
        <Icon icon="mdi:account-group" className="text-editorial-accent h-5 w-5" />
        {t("roster")}
        <span className="text-editorial-muted text-sm font-medium">{players.length}</span>
      </h2>
      <div className="xs:grid-cols-2 grid grid-cols-1 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {players.map((player) => (
          <RosterCard key={player.id} player={player} />
        ))}
      </div>
    </section>
  );
}
