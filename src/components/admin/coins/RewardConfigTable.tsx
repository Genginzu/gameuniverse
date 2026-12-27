"use client";

import { useState } from "react";
import useSWR from "swr";
import { useTranslations } from "next-intl";
import type { CoinRewardConfig } from "@/types/coins";
import { ADMIN_TABLE } from "@/components/admin/shared/adminTableStyles";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function RewardConfigTable() {
  const t = useTranslations("coins.admin");
  const tReward = useTranslations("coins.reward");
  const { data, mutate } = useSWR<{ config: CoinRewardConfig[] }>(
    "/api/admin/coins/config",
    fetcher
  );
  const [saving, setSaving] = useState<string | null>(null);

  const updateConfig = async (activityType: string, field: string, value: unknown) => {
    setSaving(activityType);
    try {
      await fetch("/api/admin/coins/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activityType, [field]: value }),
      });
      await mutate();
    } finally {
      setSaving(null);
    }
  };

  if (!data?.config) return null;

  return (
    <div className={ADMIN_TABLE.wrapper}>
      <table className={ADMIN_TABLE.table}>
        <thead className={ADMIN_TABLE.thead}>
          <tr>
            <th scope="col" className={ADMIN_TABLE.th}>{t("activityType")}</th>
            <th scope="col" className={ADMIN_TABLE.th}>{t("amount")}</th>
            <th scope="col" className={ADMIN_TABLE.th}>{t("cooldown")}</th>
            <th scope="col" className={ADMIN_TABLE.th}>{t("dailyCap")}</th>
            <th scope="col" className={ADMIN_TABLE.th}>{t("enabled")}</th>
          </tr>
        </thead>
        <tbody className={ADMIN_TABLE.tbody}>
          {data.config.map((cfg) => (
            <tr key={cfg.activityType} className={ADMIN_TABLE.rowHover}>
              <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                {tReward(cfg.activityType)}
              </td>
              <td className="px-4 py-3">
                <input
                  type="number"
                  defaultValue={cfg.amount}
                  className="glass-input w-20 rounded px-2 py-1 text-sm"
                  onBlur={(e) =>
                    updateConfig(cfg.activityType, "amount", parseInt(e.target.value, 10))
                  }
                  disabled={saving === cfg.activityType}
                />
              </td>
              <td className="px-4 py-3">
                <input
                  type="number"
                  defaultValue={cfg.cooldownSeconds ?? ""}
                  placeholder="—"
                  className="glass-input w-20 rounded px-2 py-1 text-sm"
                  onBlur={(e) =>
                    updateConfig(
                      cfg.activityType,
                      "cooldownSeconds",
                      e.target.value ? parseInt(e.target.value, 10) : null
                    )
                  }
                  disabled={saving === cfg.activityType}
                />
              </td>
              <td className="px-4 py-3">
                <input
                  type="number"
                  defaultValue={cfg.dailyCap ?? ""}
                  placeholder="—"
                  className="glass-input w-20 rounded px-2 py-1 text-sm"
                  onBlur={(e) =>
                    updateConfig(
                      cfg.activityType,
                      "dailyCap",
                      e.target.value ? parseInt(e.target.value, 10) : null
                    )
                  }
                  disabled={saving === cfg.activityType}
                />
              </td>
              <td className="px-4 py-3">
                <input
                  type="checkbox"
                  checked={cfg.enabled}
                  onChange={(e) => updateConfig(cfg.activityType, "enabled", e.target.checked)}
                  className="size-4 rounded"
                  disabled={saving === cfg.activityType}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
