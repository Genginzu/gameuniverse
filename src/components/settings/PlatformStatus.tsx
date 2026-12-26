"use client";

import { Icon } from "@iconify/react";
import { useFormatter } from "next-intl";
import type { GamingPlatform, LinkedPlatform, PlatformTranslator } from "@/types/linked-platforms";

/** Platforms with no API at all: the username is only displayed. */
const MANUAL_ONLY_PLATFORMS: GamingPlatform[] = ["ubisoft", "ea"];
/**
 * OAuth works but there is no library sync: Epic/Battle.net have no owned-games
 * API for non-partners, itch's OAuth scopes don't expose the purchased library.
 */
const SYNC_UNAVAILABLE_PLATFORMS: GamingPlatform[] = ["epic", "battlenet", "itch"];

/** Connection state, last sync time and sync availability of one platform. */
export function PlatformStatus({
  platform,
  linked,
  t,
}: {
  platform: GamingPlatform;
  linked: LinkedPlatform | null;
  t: PlatformTranslator;
}) {
  const format = useFormatter();

  if (!linked) {
    return (
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-editorial-muted flex items-center gap-1.5 text-sm">
          {t("notLinked")}
          {MANUAL_ONLY_PLATFORMS.includes(platform) && (
            <span title={t("manualOnlyHint")} className="inline-flex">
              <Icon icon="lucide:info" className="h-3.5 w-3.5 text-amber-500" />
            </span>
          )}
        </span>
      </div>
    );
  }

  const lastSynced = linked.lastSyncedAt ? new Date(linked.lastSyncedAt) : null;

  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-editorial-muted flex items-center gap-1.5 text-sm">
        <Icon icon="lucide:check-circle" className="h-4 w-4 shrink-0 text-green-500" />
        <span className="truncate">
          {linked.platformUsername ?? linked.externalId ?? t("connected")}
        </span>
      </span>
      {lastSynced && !Number.isNaN(lastSynced.getTime()) && (
        <span className="text-editorial-muted text-xs" suppressHydrationWarning>
          {t("lastSyncedAt", { when: format.relativeTime(lastSynced, new Date()) })}
        </span>
      )}
      {SYNC_UNAVAILABLE_PLATFORMS.includes(platform) && (
        <span className="text-editorial-muted flex items-center gap-1 text-xs">
          <Icon icon="lucide:info" className="h-3 w-3 shrink-0" />
          {t("syncUnavailable")}
        </span>
      )}
    </div>
  );
}
