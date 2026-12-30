"use client";

import type { ReactNode } from "react";
import { Icon } from "@iconify/react";
import { AppImage } from "@/components/ui/app-image";
import { Link } from "@/i18n/navigation";
import { SYNC_SURFACE } from "./globalSyncStyles";

const IGDB_IMG = "https://images.igdb.com/igdb/image/upload";

export interface SyncEntry {
  id: number;
  igdb_id: number;
  name: string;
  cover_image_id: string | null;
  matched_game_id?: string | null;
}

interface SyncEntryRowProps {
  entry: SyncEntry;
  /** Links the row to the admin edit page of the matched game. */
  linkToGame?: boolean;
  action?: ReactNode;
}

function EntrySummary({ entry }: { entry: SyncEntry }) {
  const cover = entry.cover_image_id
    ? `${IGDB_IMG}/t_cover_small/${entry.cover_image_id}.jpg`
    : null;
  return (
    <>
      <div className="size-10 shrink-0 overflow-hidden rounded-lg bg-gray-200 md:size-12 dark:bg-gray-700">
        {cover ? (
          <AppImage
            src={cover}
            alt={entry.name}
            width={48}
            height={48}
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full items-center justify-center">
            <Icon icon="fa:gamepad" className="size-4 text-gray-400" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-gray-900 dark:text-white">{entry.name}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">IGDB #{entry.igdb_id}</p>
      </div>
    </>
  );
}

export function SyncEntryRow({ entry, linkToGame, action }: SyncEntryRowProps) {
  const gameId = linkToGame ? entry.matched_game_id : null;
  return (
    <div className={`${SYNC_SURFACE} flex items-center gap-2 p-2 md:gap-3`}>
      {gameId ? (
        <Link
          href={`/admin/games/${gameId}/edit`}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 transition-all duration-300 hover:bg-gray-100/60 md:gap-4 md:p-2 dark:hover:bg-gray-700/30"
        >
          <EntrySummary entry={entry} />
          <Icon icon="lucide:chevron-right" className="size-4 shrink-0 text-gray-400" />
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-3 p-1 md:gap-4 md:p-2">
          <EntrySummary entry={entry} />
        </div>
      )}
      {action}
    </div>
  );
}
