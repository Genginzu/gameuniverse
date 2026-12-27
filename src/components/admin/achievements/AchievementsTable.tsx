"use client";

import { useTranslations, useLocale } from "next-intl";
import { Button } from "@/components/ui/button";
import { AdminTableSkeleton } from "@/components/admin/shared/AdminTableSkeleton";
import { AdminSearchBar } from "@/components/admin/shared/AdminSearchBar";
import { AdminTablePagination } from "@/components/admin/shared/AdminTablePagination";
import type { AdminAchievement } from "@/types/admin-achievements";
import type { PaginationInfo } from "@/types/pagination";
import { Icon } from "@iconify/react";
import { ADMIN_TABLE } from "@/components/admin/shared/adminTableStyles";

export interface AchievementsTableProps {
  achievements: AdminAchievement[];
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  onSearch: (query: string) => void;
  onSort: (field: string, order: "asc" | "desc") => void;
  onEdit: (id: string) => void;
  onDelete: (achievement: AdminAchievement) => void;
  isLoading: boolean;
  currentSort: { field: string; order: "asc" | "desc" };
  currentSearch: string;
}

type SortField = "key" | "category" | "tier" | "threshold" | "xp_value" | "name";

function getAchievementName(achievement: AdminAchievement, locale: string): string {
  return locale === "en" ? achievement.nameEn : achievement.nameFr;
}

export function AchievementsTable({
  achievements,
  pagination,
  onPageChange,
  onSearch,
  onSort,
  onEdit,
  onDelete,
  isLoading,
  currentSort,
  currentSearch = "",
}: AchievementsTableProps) {
  const t = useTranslations("adminAchievements");
  const locale = useLocale();

  const handleSortClick = (field: SortField) => {
    const newOrder = currentSort?.field === field && currentSort.order === "asc" ? "desc" : "asc";
    onSort(field, newOrder);
  };
  const renderSortIcon = (field: SortField) => {
    if (currentSort?.field !== field) return <Icon icon="fa:sort" className="h-3 w-3 opacity-40" />;
    return currentSort.order === "asc" ? (
      <Icon icon="fa:sort-up" className="h-3 w-3" />
    ) : (
      <Icon icon="fa:sort-down" className="h-3 w-3" />
    );
  };

  const sortableColumns: { field: SortField; label: string }[] = [
    { field: "key", label: t("columns.key") },
    { field: "category", label: t("columns.category") },
    { field: "tier", label: t("columns.tier") },
    { field: "threshold", label: t("columns.threshold") },
    { field: "xp_value", label: t("columns.xpValue") },
    { field: "name", label: t("columns.name") },
  ];

  return (
    <div className="space-y-4">
      <AdminSearchBar
        currentSearch={currentSearch}
        onSearch={onSearch}
        placeholder={t("searchPlaceholder")}
        buttonLabel={t("search")}
      />
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t("totalAchievements", { count: pagination.totalCount })}
      </p>

      {isLoading ? (
        <AdminTableSkeleton columns={6} rows={8} />
      ) : achievements.length === 0 ? (
        <div className={ADMIN_TABLE.empty}>
          <p className="text-gray-500 dark:text-gray-400">{t("noAchievements")}</p>
        </div>
      ) : (
        <>
          <div className={ADMIN_TABLE.wrapper}>
            <table className={ADMIN_TABLE.table} role="table">
              <thead className={ADMIN_TABLE.thead}>
                <tr>
                  {sortableColumns.map((col) => (
                    <th key={col.field} scope="col" className="px-4 py-3">
                      <button
                        type="button"
                        className={ADMIN_TABLE.sortButton}
                        onClick={() => handleSortClick(col.field)}
                      >
                        {col.label}
                        {renderSortIcon(col.field)}
                      </button>
                    </th>
                  ))}
                  <th
                    scope="col"
                    className={ADMIN_TABLE.th}
                  >
                    {t("columns.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className={ADMIN_TABLE.tbody}>
                {achievements.map((achievement) => (
                  <tr
                    key={achievement.id}
                    className={`cursor-pointer ${ADMIN_TABLE.rowHover}`}
                    onClick={() => onEdit(achievement.id)}
                  >
                    <td className="px-4 py-3 font-mono text-sm text-gray-900 dark:text-white">
                      {achievement.key}
                    </td>
                    <td className="px-4 py-3 text-gray-900 dark:text-white">
                      {t(`categories.${achievement.category}`)}
                    </td>
                    <td className="px-4 py-3 text-gray-900 dark:text-white">
                      {t(`tiers.${achievement.tier}`)}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {achievement.threshold}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {achievement.xpValue}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                      {getAchievementName(achievement, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onEdit(achievement.id)}
                          aria-label={t("editAchievement", {
                            name: getAchievementName(achievement, locale),
                          })}
                          className={ADMIN_TABLE.actionButton}
                        >
                          <Icon icon="fa:edit" className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDelete(achievement)}
                          aria-label={t("deleteAchievement", {
                            name: getAchievementName(achievement, locale),
                          })}
                          className={`${ADMIN_TABLE.actionButton} text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300`}
                        >
                          <Icon icon="fa:trash" className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <AdminTablePagination pagination={pagination} onPageChange={onPageChange} />
        </>
      )}
    </div>
  );
}
