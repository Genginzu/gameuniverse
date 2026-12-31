"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import useSWR, { useSWRConfig } from "swr";
import { Icon } from "@iconify/react";
import type { WebhookDiffResult, ApplyDiffResult } from "@/types/webhook-diff";
import { DiffRow } from "./WebhookDiffRow";
import { ADMIN_TABLE } from "@/components/admin/shared/adminTableStyles";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

/** Event list pages, refreshed so the list shows the new status on return. */
const isEventListKey = (key: unknown) =>
  typeof key === "string" && key.startsWith("/api/admin/webhooks/events?");

interface WebhookEventDiffProps {
  eventId: string;
}

export function WebhookEventDiff({ eventId }: WebhookEventDiffProps) {
  const t = useTranslations("webhooks.diff");
  const router = useRouter();
  const [forceFields, setForceFields] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState(false);
  const [result, setResult] = useState<ApplyDiffResult | null>(null);

  const { mutate: mutateCache } = useSWRConfig();
  const { data, error, isLoading } = useSWR<WebhookDiffResult>(
    `/api/admin/webhooks/events/${eventId}/diff`,
    fetcher
  );

  const toggleForce = (field: string) => {
    setForceFields((prev) => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field);
      else next.add(field);
      return next;
    });
  };

  const handleApply = async () => {
    if (!data) return;
    setApplying(true);
    try {
      const res = await fetch(`/api/admin/webhooks/events/${eventId}/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceFields: Array.from(forceFields) }),
      });
      const json = (await res.json()) as ApplyDiffResult;
      setResult(json);
      if (json.success) {
        await mutateCache(isEventListKey);
        router.push("/admin/webhooks");
      }
    } catch {
      setResult({ success: false, appliedFields: [], skippedFields: [], error: "Network error" });
    } finally {
      setApplying(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Icon icon="lucide:loader-2" className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (error || !data || (data as unknown as { error: string }).error) {
    const msg = (data as unknown as { error: string })?.error ?? "Unknown error";
    return (
      <div className="p-6">
        <button
          onClick={() => router.push("/admin/webhooks")}
          className="mb-4 flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <Icon icon="lucide:arrow-left" className="h-4 w-4" />
          {t("back")}
        </button>
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-6 text-center dark:border-red-800 dark:bg-red-900/20">
          <Icon icon="lucide:alert-circle" className="mx-auto h-8 w-8 text-red-500" />
          <p className="mt-2 text-sm text-red-600 dark:text-red-400">{msg}</p>
        </div>
      </div>
    );
  }

  const hasDifferences = data.fields.some((field) => field.status !== "unchanged");
  // A processed event was already decided: only a new overwrite selection reopens it.
  const alreadyDecided = data.eventStatus === "processed" && forceFields.size === 0;
  const showApply = data.reviewCount > 0 && !result?.success && !alreadyDecided;

  return (
    <div className="space-y-6 p-4 lg:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            onClick={() => router.push("/admin/webhooks")}
            className="mb-2 flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <Icon icon="lucide:arrow-left" className="h-4 w-4" />
            {t("back")}
          </button>
          <h1 className="neon-text text-2xl font-bold text-gray-900 dark:text-white">
            {t("title", { name: data.gameName })}
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            IGDB #{data.igdbId} — {t("changedCount", { count: data.changedCount })}
            {data.reviewCount > 0 && (
              <span className="ml-2 text-amber-600 dark:text-amber-400">
                ({t("reviewCount", { count: data.reviewCount })})
              </span>
            )}
          </p>
        </div>
        <Link
          href={`/admin/games/${data.gameId}/edit`}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-palette-secondary-50 text-palette-secondary-700 hover:bg-palette-secondary-100 dark:bg-palette-secondary-900/20 dark:text-palette-secondary-400 dark:hover:bg-palette-secondary-900/40 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-all duration-300"
        >
          <Icon icon="lucide:external-link" className="h-4 w-4" />
          {t("openGame")}
        </Link>
      </div>

      {result && (
        <div
          className={`rounded-xl border p-4 ${result.success ? "border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-900/20" : "border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-900/20"}`}
        >
          <p
            className={`text-sm font-medium ${result.success ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"}`}
          >
            {result.success ? t("applySuccess") : t("applyError")}
          </p>
          {result.appliedFields.length > 0 && (
            <p className="mt-1 text-xs text-green-600 dark:text-green-500">
              {t("applied")}: {result.appliedFields.join(", ")}
            </p>
          )}
          {result.skippedFields.length > 0 && (
            <p className="mt-1 text-xs text-amber-600 dark:text-amber-500">
              {t("skipped")}: {result.skippedFields.join(", ")}
            </p>
          )}
        </div>
      )}

      <div className={ADMIN_TABLE.wrapper}>
        <table className={ADMIN_TABLE.table}>
          <thead className={ADMIN_TABLE.thead}>
            <tr>
              <th className={ADMIN_TABLE.th}>
                {t("columns.field")}
              </th>
              <th className={ADMIN_TABLE.th}>
                {t("columns.localValue")}
              </th>
              <th className={ADMIN_TABLE.th}>
                {t("columns.igdbValue")}
              </th>
              <th className={ADMIN_TABLE.th}>
                {t("columns.status")}
              </th>
              <th className={ADMIN_TABLE.th}>
                {t("columns.action")}
              </th>
            </tr>
          </thead>
          <tbody className={ADMIN_TABLE.tbody}>
            {data.fields.map((field) => (
              <DiffRow
                key={field.field}
                field={field}
                forced={forceFields.has(field.field)}
                onToggleForce={() => toggleForce(field.field)}
                applied={result?.success ?? false}
              />
            ))}
          </tbody>
        </table>
      </div>

      {showApply && (
        <div className="flex justify-end">
          <button
            onClick={handleApply}
            disabled={applying}
            className="from-cta-from to-cta-to flex items-center gap-2 rounded-xl bg-linear-to-r px-6 py-2.5 text-sm font-medium text-white shadow-lg transition-all hover:shadow-xl disabled:opacity-50"
          >
            {applying ? (
              <Icon icon="lucide:loader-2" className="h-4 w-4 animate-spin" />
            ) : (
              <Icon icon="lucide:check" className="h-4 w-4" />
            )}
            {forceFields.size > 0 ? t("applyChanges") : t("keepLocal")}
          </button>
        </div>
      )}

      {!hasDifferences && (
        <div className={ADMIN_TABLE.empty}>
          <Icon icon="lucide:check-circle" className="mx-auto h-10 w-10 text-green-500" />
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t("noChanges")}</p>
        </div>
      )}
    </div>
  );
}
