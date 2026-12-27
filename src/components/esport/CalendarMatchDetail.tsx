"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CalendarMatchFaceOff } from "@/components/esport/CalendarMatchFaceOff";
import { CalendarMatchBetForm } from "@/components/esport/CalendarMatchBetForm";
import { useAuth } from "@/hooks/useAuth";
import type { EsportCalendarMatch } from "@/types/esport";

interface CalendarMatchDetailProps {
  match: EsportCalendarMatch;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STATUS_STYLES: Record<string, string> = {
  running: "bg-emerald-500/15 text-emerald-300",
  finished: "bg-white/10 text-editorial-muted",
};

function formatMatchDate(beginAt: string) {
  const date = new Date(beginAt);
  const day = date.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const time = date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return { day, time };
}

export function CalendarMatchDetail({ match, open, onOpenChange }: CalendarMatchDetailProps) {
  const t = useTranslations("esport.calendar");
  const { user } = useAuth();
  const canBet = match.status === "not_started" && user && match.opponent1 && match.opponent2;
  const { day, time } = formatMatchDate(match.beginAt);

  const statusLabel =
    match.status === "running"
      ? t("matchLive")
      : match.status === "finished"
        ? t("matchFinished")
        : t("matchUpcoming");
  const statusStyle = STATUS_STYLES[match.status] ?? "bg-editorial-accent/15 text-editorial-accent";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="editorial-esport border-editorial-line bg-editorial-2 max-h-[90vh] w-[95vw] gap-5 overflow-y-auto rounded-2xl p-5 text-white sm:max-w-md sm:rounded-2xl sm:p-6">
        <DialogHeader className="space-y-2 pr-8 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-editorial-accent bg-editorial-accent/15 rounded-md px-2 py-0.5 text-xs font-semibold">
              {match.game}
            </span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusStyle}`}>
              {match.status === "running" && (
                <span className="mr-1 inline-block size-1.5 animate-pulse rounded-full bg-emerald-400 align-middle" />
              )}
              {statusLabel}
            </span>
          </div>
          <DialogTitle className="text-base leading-snug font-bold text-white sm:text-lg">
            {match.name}
          </DialogTitle>
          <DialogDescription className="text-editorial-muted flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="flex items-center gap-1.5 capitalize">
              <Icon icon="mdi:calendar" className="size-4" />
              {day}
            </span>
            <span className="flex items-center gap-1.5">
              <Icon icon="mdi:clock-outline" className="size-4" />
              {time}
            </span>
          </DialogDescription>
        </DialogHeader>

        <CalendarMatchFaceOff match={match} />

        {canBet && <CalendarMatchBetForm match={match} />}
      </DialogContent>
    </Dialog>
  );
}
