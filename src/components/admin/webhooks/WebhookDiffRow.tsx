"use client";

import { useTranslations } from "next-intl";
import { Icon } from "@iconify/react";
import { AppImage } from "@/components/ui/app-image";
import type { DiffField, DiffFieldStatus } from "@/types/webhook-diff";

interface DiffRowProps {
  field: DiffField;
  forced: boolean;
  onToggleForce: () => void;
  applied: boolean;
}

const STATUS_STYLES: Record<DiffFieldStatus, string> = {
  unchanged: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  filled: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  review: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  kept: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
  overwritten:
    "bg-palette-primary-100 text-palette-primary-800 dark:bg-palette-primary-900/30 dark:text-palette-primary-400",
};

/** Image fields shown as thumbnails so the admin can compare them. */
const IMAGE_SIZES: Record<string, { width: number; height: number }> = {
  cover_image: { width: 96, height: 128 },
  background_image: { width: 192, height: 108 },
};

function DiffImage({ url, field }: { url: string; field: string }) {
  const t = useTranslations("webhooks.diff");
  const size = IMAGE_SIZES[field];
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={t("openImage")}
      className="group inline-flex flex-col gap-1"
    >
      <AppImage
        src={url}
        alt=""
        width={size.width}
        height={size.height}
        className="rounded-lg border border-gray-200 object-cover transition-all duration-300 group-hover:opacity-80 dark:border-gray-700"
        style={{ width: size.width, height: size.height }}
      />
      <span className="max-w-48 truncate text-xs text-gray-500 dark:text-gray-400">{url}</span>
    </a>
  );
}

function DiffValue({ value, count, field }: { value: string | null; count?: number; field: string }) {
  const t = useTranslations("webhooks.diff");
  if (value && field in IMAGE_SIZES) return <DiffImage url={value} field={field} />;
  const text = value ?? (count ? t("itemCount", { count }) : "—");
  return <div className="break-words whitespace-pre-wrap">{text}</div>;
}

export function DiffRow({ field, forced, onToggleForce, applied }: DiffRowProps) {
  const t = useTranslations("webhooks.diff");
  const highlighted = field.status === "review" || field.status === "filled";

  return (
    <tr
      className={`transition-colors ${highlighted ? "bg-yellow-50/30 dark:bg-yellow-900/5" : "hover:bg-gray-50/50 dark:hover:bg-gray-800/30"}`}
    >
      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
        {t(field.label)}
        {field.hasOverride && (
          <span className="ml-2 inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
            <Icon icon="lucide:shield" className="h-3 w-3" />
            {t("adminEdited")}
          </span>
        )}
      </td>
      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
        <DiffValue value={field.localValue} count={field.localCount} field={field.field} />
      </td>
      <td
        className={`px-4 py-3 ${highlighted ? "text-palette-secondary-700 dark:text-palette-secondary-400 font-medium" : "text-gray-600 dark:text-gray-300"}`}
      >
        <DiffValue value={field.igdbValue} count={field.igdbCount} field={field.field} />
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[field.status]}`}
        >
          {t(`statuses.${field.status}`)}
        </span>
      </td>
      <td className="px-4 py-3">
        {field.status === "review" && !applied && (
          <button
            onClick={onToggleForce}
            className={`flex min-h-[44px] items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${forced ? "bg-amber-500 text-white shadow-sm" : "border border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-400 dark:hover:bg-amber-900/20"}`}
          >
            <Icon icon={forced ? "lucide:check" : "lucide:replace"} className="h-3 w-3" />
            {forced ? t("willOverwrite") : t("overwrite")}
          </button>
        )}
        {field.status === "filled" && (
          <span className="text-xs text-green-600 dark:text-green-400">
            <Icon icon="lucide:plus" className="inline h-3 w-3" /> {t("autoApply")}
          </span>
        )}
        {field.status === "kept" && (
          <span className="text-xs text-gray-500 dark:text-gray-400">{t("keptLocal")}</span>
        )}
      </td>
    </tr>
  );
}
