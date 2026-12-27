"use client";

import { Icon } from "@iconify/react";
import { Button } from "@/components/ui/button";
import {
  PLATFORM_META,
  type GamingPlatform,
  type LinkedPlatform,
  type PlatformTranslator,
} from "@/types/linked-platforms";
import { isSyncablePlatform, type SyncablePlatform } from "@/types/library-sync";

const OAUTH_ROUTES: Partial<Record<GamingPlatform, string>> = {
  steam: "/api/auth/steam",
  xbox: "/api/auth/xbox",
  epic: "/api/auth/epic",
  discord: "/api/auth/discord",
  battlenet: "/api/auth/battlenet",
  itch: "/api/auth/itch",
};

const CONNECT_ICONS = { oauth: "lucide:log-in", npsso: "lucide:key", manual: "lucide:plus" };

const ACTION_CLASS =
  "hover:bg-editorial-accent/12 hover:text-editorial-accent min-h-[44px] min-w-[44px] rounded-md text-white/70";

/** Starts the OAuth flow, returning to the current page (e.g. Connections) afterwards. */
function startOAuthConnect(platform: GamingPlatform) {
  const route = OAUTH_ROUTES[platform];
  if (!route) return;
  const returnTo = encodeURIComponent(window.location.pathname);
  window.location.href = `${route}?returnTo=${returnTo}`;
}

interface PlatformActionsProps {
  platform: GamingPlatform;
  linked: LinkedPlatform | null;
  saving: boolean;
  syncBusy: boolean;
  t: PlatformTranslator;
  onStartEdit: () => void;
  onSyncLibrary: (platform: SyncablePlatform) => void;
  onToggleVisibility: () => void;
  onRemove: () => void;
}

export function PlatformActions({
  platform,
  linked,
  saving,
  syncBusy,
  t,
  onStartEdit,
  onSyncLibrary,
  onToggleVisibility,
  onRemove,
}: PlatformActionsProps) {
  const { authType } = PLATFORM_META[platform];

  if (!linked) {
    const onConnect = authType === "oauth" ? () => startOAuthConnect(platform) : onStartEdit;
    return (
      <div className="flex shrink-0 gap-1">
        <Button size="sm" variant="ghost" onClick={onConnect} className={ACTION_CLASS}>
          <Icon icon={CONNECT_ICONS[authType]} className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 gap-1">
      {authType === "manual" && (
        <Button size="sm" variant="ghost" onClick={onStartEdit} className={ACTION_CLASS}>
          <Icon icon="lucide:pencil" className="h-4 w-4" />
        </Button>
      )}
      {isSyncablePlatform(platform) && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onSyncLibrary(platform)}
          disabled={syncBusy || saving}
          className={ACTION_CLASS}
          title={t("syncLibrary")}
        >
          <Icon
            icon={syncBusy ? "lucide:loader-2" : "lucide:refresh-cw"}
            className={`h-4 w-4 ${syncBusy ? "animate-spin" : ""}`}
          />
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        onClick={onToggleVisibility}
        disabled={saving}
        className={ACTION_CLASS}
        title={linked.isPublic ? t("makePrivate") : t("makePublic")}
      >
        <Icon icon={linked.isPublic ? "lucide:eye" : "lucide:eye-off"} className="h-4 w-4" />
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={onRemove}
        disabled={saving}
        className="min-h-[44px] min-w-[44px] rounded-md text-red-500 hover:text-red-600"
      >
        <Icon icon="lucide:trash-2" className="h-4 w-4" />
      </Button>
    </div>
  );
}
