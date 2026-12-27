"use client";

import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";
import { LazyImage } from "@/components/ui/lazy-image";
import { cn } from "@/lib/utils";
import type { EsportTeamFormResult, EsportTeamRosterPreview } from "@/types/esport";

const FORM_TONE: Record<EsportTeamFormResult, string> = {
  win: "bg-emerald-500/20 text-emerald-300 ring-emerald-500/40",
  loss: "bg-red-500/20 text-red-300 ring-red-500/40",
  draw: "bg-white/10 text-white/70 ring-white/20",
};

export function TeamRosterPreview({
  count,
  players,
}: {
  count: number;
  players: EsportTeamRosterPreview[];
}) {
  const t = useTranslations("esport.teams");

  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex -space-x-2">
        {players.map((player) => (
          <div
            key={player.id}
            title={player.name}
            className="border-editorial-2 bg-editorial-3 relative h-7 w-7 overflow-hidden rounded-full border-2"
          >
            {player.imageUrl ? (
              <LazyImage
                src={player.imageUrl}
                alt={player.name}
                fill
                className="object-cover"
                sizes="28px"
              />
            ) : (
              <span className="text-editorial-muted flex h-full w-full items-center justify-center text-[10px] font-bold uppercase">
                {player.name.slice(0, 2)}
              </span>
            )}
          </div>
        ))}
        {players.length === 0 && (
          <Icon icon="mdi:account-group-outline" className="text-editorial-muted h-5 w-5" />
        )}
      </div>
      <span className="text-editorial-muted text-xs font-medium">
        {t("playerCount", { count })}
      </span>
    </div>
  );
}

export function TeamRecentForm({ results }: { results: EsportTeamFormResult[] }) {
  const t = useTranslations("esport.teams");

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-editorial-muted text-xs font-semibold tracking-wider uppercase">
        {t("recentForm", { count: results.length })}
      </span>
      {results.length === 0 ? (
        <span className="text-editorial-muted text-xs italic">{t("noRecentMatches")}</span>
      ) : (
        <ol className="flex gap-1">
          {results.map((result, index) => (
            <li
              key={index}
              title={t(`formLabel.${result}`)}
              aria-label={t(`formLabel.${result}`)}
              className={cn(
                "flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ring-1 ring-inset",
                FORM_TONE[result]
              )}
            >
              {t(`formShort.${result}`)}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
