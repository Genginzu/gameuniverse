"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";

import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { DashedEmptyState } from "@/components/shared/DashedEmptyState";
import { EditorialPageHeader } from "@/components/shared/EditorialPageHeader";
import { EsportHowItWorks } from "@/components/esport/EsportHowItWorks";

const STEPS = [
  { key: "draft", icon: "mdi:account-plus" },
  { key: "score", icon: "mdi:chart-line" },
  { key: "compete", icon: "mdi:trophy" },
] as const;

/**
 * `/esport/fantasy` is a "coming soon" page: leagues, pro player pricing and
 * scoring do not exist yet (roster actions answer 501), so it only explains
 * the planned rules and points to predictions.
 */
export function EsportFantasyContent() {
  const t = useTranslations("esport.fantasy");

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <EditorialPageHeader
        kicker={t("kicker")}
        title={t("title")}
        titleAccent={t("titleAccent")}
        subtitle={t("subtitle")}
        className="mb-8"
      >
        <span className="border-editorial-accent/40 bg-editorial-accent/15 text-editorial-accent mt-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium">
          <Icon icon="mdi:clock-outline" className="size-4" aria-hidden />
          {t("comingSoon")}
        </span>
      </EditorialPageHeader>

      <p className="text-editorial-muted mb-4 text-base">
        <span className="font-semibold text-white">{t("comingSoonTitle")}.</span>{" "}
        {t("comingSoonDescription")}
      </p>

      <EsportHowItWorks
        kicker={t("rulesKicker")}
        steps={STEPS.map(({ key, icon }) => ({
          icon,
          title: t(`steps.${key}.title`),
          description: t(`steps.${key}.description`),
        }))}
      />

      <DashedEmptyState
        icon="mdi:crystal-ball"
        title={t("meanwhile.title")}
        description={t("meanwhile.description")}
      >
        <Button asChild className="btn-filled">
          <Link href="/esport/predictions">
            <Icon icon="mdi:dice-multiple" className="mr-2 size-4" aria-hidden />
            {t("meanwhile.cta")}
          </Link>
        </Button>
      </DashedEmptyState>
    </div>
  );
}
