"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useAdminEsportPlayers } from "@/hooks/useAdminEsport";
import { AdminSearchBar } from "@/components/admin/shared/AdminSearchBar";
import { AdminTableSkeleton } from "@/components/admin/shared/AdminTableSkeleton";
import { Pagination } from "@/components/shared/Pagination";
import { Icon } from "@iconify/react";
import { Button } from "@/components/ui/button";
import { AppImage } from "@/components/ui/app-image";
import { ADMIN_TABLE } from "@/components/admin/shared/adminTableStyles";

export function EsportPlayersList() {
  const t = useTranslations("admin.esport");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const { items, total, totalPages, isLoading, remove } = useAdminEsportPlayers(page, 20, search);

  const handleDelete = async (id: string, _name: string) => {
    if (!window.confirm(t("players.deleteConfirm"))) return;
    try {
      await remove(id);
    } catch {
      alert(t("deleteError"));
    }
  };

  if (isLoading) return <AdminTableSkeleton columns={6} rows={8} showImage />;

  return (
    <div className="space-y-4">
      <AdminSearchBar
        currentSearch={search}
        onSearch={(q) => {
          setSearch(q);
          setPage(1);
        }}
        placeholder={t("players.searchPlaceholder")}
        buttonLabel={t("search")}
      />
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t("totalCount", { count: total })}
      </p>

      {items.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-8 text-center">
          <Icon icon="mdi:account-outline" className="mb-3 size-10 text-gray-400" />
          <p className="text-sm text-gray-500 dark:text-gray-400">{t("players.noPlayers")}</p>
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {items.map((player) => (
              <div key={player.id} className="glass-card flex items-center gap-3 rounded-2xl p-3">
                <div className="size-10 shrink-0 overflow-hidden rounded-lg bg-gray-200 dark:bg-gray-700">
                  {player.image_url ? (
                    <AppImage
                      src={player.image_url}
                      alt={player.name}
                      width={40}
                      height={40}
                      className="size-full object-cover"
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center">
                      <Icon icon="mdi:account" className="size-4 text-gray-400" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                    {player.name}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {player.role ?? "—"} · {player.team_name ?? "—"} · {player.game}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(player.id, player.name)}
                  className="shrink-0 text-red-500"
                >
                  <Icon icon="fa:trash" className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className={`hidden md:block ${ADMIN_TABLE.wrapper}`}>
            <table className={ADMIN_TABLE.table}>
              <thead className={ADMIN_TABLE.thead}>
                <tr>
                  {(["name", "role", "team", "nationality", "game", "actions"] as const).map(
                    (col) => (
                      <th
                        key={col}
                        className={ADMIN_TABLE.th}
                      >
                        {t(`players.${col}`)}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className={ADMIN_TABLE.tbody}>
                {items.map((player) => (
                  <tr key={player.id} className={ADMIN_TABLE.rowHover}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="size-8 shrink-0 overflow-hidden rounded-lg bg-gray-200 dark:bg-gray-700">
                          {player.image_url ? (
                            <AppImage
                              src={player.image_url}
                              alt=""
                              width={32}
                              height={32}
                              className="size-full object-cover"
                            />
                          ) : (
                            <div className="flex size-full items-center justify-center">
                              <Icon icon="mdi:account" className="size-3 text-gray-400" />
                            </div>
                          )}
                        </div>
                        <span className="font-medium text-gray-900 dark:text-white">
                          {player.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {player.role ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {player.team_name ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {player.nationality ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{player.game}</td>
                    <td className="px-4 py-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(player.id, player.name)}
                        className={`${ADMIN_TABLE.actionButton} text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300`}
                      >
                        <Icon icon="fa:trash" className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalCount={total}
              onPageChange={setPage}
            />
          )}
        </>
      )}
    </div>
  );
}
