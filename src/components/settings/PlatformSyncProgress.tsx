"use client";

import { Icon } from "@iconify/react";
import { Link } from "@/i18n/navigation";
import type { PlatformTranslator } from "@/types/linked-platforms";
import type { LibrarySyncJob } from "@/types/library-sync";

/** Status line or live progress bar of the latest library sync job. */
export function PlatformSyncProgress({
  job,
  t,
}: {
  job: LibrarySyncJob | null;
  t: PlatformTranslator;
}) {
  if (!job) return null;

  if (job.status === "failed") {
    return (
      <p className="text-xs text-red-400">{t("syncFailed", { error: job.errorMessage ?? "" })}</p>
    );
  }

  if (job.status === "succeeded") return <SyncSucceeded job={job} t={t} />;
  if (job.status === "pending" || job.status === "running") return <SyncRunning job={job} t={t} />;
  return null;
}

function SyncSucceeded({ job, t }: { job: LibrarySyncJob; t: PlatformTranslator }) {
  if (job.total === 0) {
    return (
      <p className="text-editorial-muted text-xs">
        {job.privateProfile ? t("syncPrivateProfile") : t("syncEmpty")}
      </p>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="text-editorial-muted flex min-w-0 items-center gap-1.5">
        <Icon icon="lucide:check-circle" className="h-3.5 w-3.5 shrink-0 text-green-500" />
        <span className="truncate">
          {t("syncResult", { matched: job.matched, total: job.total })}
          {job.imported > 0 ? ` · ${t("syncImportedShort", { imported: job.imported })}` : ""}
        </span>
      </span>
      <Link href="/library" className="text-editorial-accent shrink-0 font-medium hover:underline">
        {t("viewLibrary")} →
      </Link>
    </div>
  );
}

function SyncRunning({ job, t }: { job: LibrarySyncJob; t: PlatformTranslator }) {
  const total = job.total || 0;
  const done = Math.max(job.processed, job.imported);
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  const phaseLabel =
    job.phase === "importing" && job.currentItem
      ? t("syncImportingGame", { game: job.currentItem })
      : t(`syncPhase.${job.phase}`);

  return (
    <div className="flex flex-col gap-1">
      <div className="text-editorial-muted flex items-center justify-between text-xs">
        <span className="flex min-w-0 items-center gap-1.5">
          <Icon icon="lucide:loader-2" className="h-3.5 w-3.5 shrink-0 animate-spin" />
          <span className="truncate">{phaseLabel}</span>
        </span>
        <span className="shrink-0">
          {total > 0 ? t("syncCount", { processed: done, total }) : ""}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
        <div
          className="from-editorial-accent to-palette-accent-500 h-full rounded-full bg-gradient-to-r transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
