"use client";

import { Icon } from "@iconify/react";
import {
  PLATFORM_META,
  type GamingPlatform,
  type LinkedPlatform,
  type PlatformTranslator,
} from "@/types/linked-platforms";
import type { LibrarySyncJob, SyncablePlatform } from "@/types/library-sync";
import { PlatformActions } from "./PlatformActions";
import { PlatformEditingRow } from "./PlatformEditingRow";
import { PlatformStatus } from "./PlatformStatus";
import { PlatformSyncProgress } from "./PlatformSyncProgress";

interface PlatformRowProps {
  platform: GamingPlatform;
  linked: LinkedPlatform | null;
  isEditing: boolean;
  editValue: string;
  saving: boolean;
  syncing: boolean;
  job?: LibrarySyncJob | null;
  t: PlatformTranslator;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onEditValueChange: (v: string) => void;
  onSaveManual: () => void;
  onConnectPsn: () => void;
  onSyncLibrary: (platform: SyncablePlatform) => void;
  onToggleVisibility: () => void;
  onRemove: () => void;
}

export function PlatformRow({
  platform,
  linked,
  isEditing,
  editValue,
  saving,
  syncing,
  job = null,
  t,
  onStartEdit,
  onCancelEdit,
  onEditValueChange,
  onSaveManual,
  onConnectPsn,
  onSyncLibrary,
  onToggleVisibility,
  onRemove,
}: PlatformRowProps) {
  const meta = PLATFORM_META[platform];
  const jobRunning = job?.status === "pending" || job?.status === "running";

  return (
    <div className="border-editorial-line bg-editorial-3 flex flex-col gap-2 rounded-md border p-3 transition-all">
      <div className="flex items-center gap-3">
        <div className="flex w-28 shrink-0 items-center gap-2 sm:w-32">
          <Icon icon={meta.icon} className={`h-6 w-6 shrink-0 ${meta.color}`} />
          <span className="truncate text-sm font-medium text-white/85">
            {t(`names.${platform}`)}
          </span>
        </div>

        {isEditing ? (
          <PlatformEditingRow
            platform={platform}
            authType={meta.authType}
            editValue={editValue}
            saving={saving}
            t={t}
            onEditValueChange={onEditValueChange}
            onSave={meta.authType === "npsso" ? onConnectPsn : onSaveManual}
            onCancel={onCancelEdit}
          />
        ) : (
          <div className="flex flex-1 items-center justify-between gap-2">
            <PlatformStatus platform={platform} linked={linked} t={t} />
            <PlatformActions
              platform={platform}
              linked={linked}
              saving={saving}
              syncBusy={syncing || jobRunning}
              t={t}
              onStartEdit={onStartEdit}
              onSyncLibrary={onSyncLibrary}
              onToggleVisibility={onToggleVisibility}
              onRemove={onRemove}
            />
          </div>
        )}
      </div>

      <PlatformSyncProgress job={job} t={t} />
    </div>
  );
}
