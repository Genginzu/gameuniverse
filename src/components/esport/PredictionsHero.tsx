"use client";

import { Icon } from "@iconify/react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { EditorialPageHeader } from "@/components/shared/EditorialPageHeader";

interface PredictionsHeroProps {
  /** Null when signed out or while the wallet loads. */
  balance: number | null;
}

/** Page header of `/esport/predictions`: promise, balance and the two ways to place a bet. */
export function PredictionsHero({ balance }: PredictionsHeroProps) {
  const t = useTranslations("esport.predictions");

  return (
    <EditorialPageHeader
      kicker={t("kicker")}
      title={t("title")}
      titleAccent={t("titleAccent")}
      subtitle={t("subtitle")}
      className="mb-8"
    >
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {balance !== null && (
          <span className="border-editorial-line bg-editorial-2 inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-sm">
            <Icon icon="mdi:coin" className="size-5 text-amber-400" aria-hidden />
            <span className="text-editorial-muted">{t("balance")}</span>
            <span className="font-bold text-white tabular-nums">{balance} GU</span>
          </span>
        )}
        <Button asChild className="btn-filled w-full sm:w-auto">
          <Link href="/esport/calendar">
            <Icon icon="mdi:dice-multiple" className="mr-2 size-4" aria-hidden />
            {t("ctaBet")}
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="border-editorial-line bg-editorial-2 hover:bg-editorial-3 w-full text-white hover:text-white sm:w-auto"
        >
          <Link href="/esport/tournaments">
            <Icon icon="mdi:trophy-outline" className="mr-2 size-4" aria-hidden />
            {t("ctaTournaments")}
          </Link>
        </Button>
      </div>
    </EditorialPageHeader>
  );
}
