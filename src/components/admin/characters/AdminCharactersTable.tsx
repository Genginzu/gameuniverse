"use client";

import { AppImage } from "@/components/ui/app-image";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { AdminTableSkeleton } from "@/components/admin/shared/AdminTableSkeleton";
import { AdminSearchBar } from "@/components/admin/shared/AdminSearchBar";
import { AdminTablePagination } from "@/components/admin/shared/AdminTablePagination";
import type { AdminCharacter } from "@/types/admin-characters";
import type { PaginationInfo } from "@/types/pagination";
import { Icon } from "@iconify/react";
import { ADMIN_TABLE } from "@/components/admin/shared/adminTableStyles";

export interface AdminCharactersTableProps {
  characters: AdminCharacter[];
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  onSearch: (query: string) => void;
  onSort: (field: string, order: "asc" | "desc") => void;
  onEdit: (id: string) => void;
  onDelete: (character: AdminCharacter) => void;
  canDelete: boolean;
  isLoading: boolean;
  hasError?: boolean;
  currentSort?: { field: string; order: "asc" | "desc" };
  currentSearch?: string;
}

type SortField = "name" | "role" | "updated_at";

export function AdminCharactersTable({
  characters,
  pagination,
  onPageChange,
  onSearch,
  onSort,
  onEdit,
  onDelete,
  canDelete,
  isLoading,
  hasError = false,
  currentSort,
  currentSearch = "",
}: AdminCharactersTableProps) {
  const t = useTranslations("admin.characters");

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

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "—";
    try {
      return new Date(dateStr).toLocaleDateString();
    } catch {
      return "—";
    }
  };

  return (
    <div className="space-y-4">
      <AdminSearchBar
        currentSearch={currentSearch}
        onSearch={onSearch}
        placeholder={t("searchPlaceholder")}
        buttonLabel={t("search")}
      />
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {t("totalCharacters", { count: pagination.totalCount })}
      </p>

      {isLoading ? (
        <AdminTableSkeleton columns={5} rows={8} showImage />
      ) : hasError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50/60 p-8 text-center backdrop-blur-xl dark:border-red-800 dark:bg-red-900/20"
        >
          <p className="text-red-600 dark:text-red-400">{t("listError")}</p>
        </div>
      ) : characters.length === 0 ? (
        <div className={ADMIN_TABLE.empty}>
          <p className="text-gray-500 dark:text-gray-400">{t("noCharacters")}</p>
        </div>
      ) : (
        <>
          <div className={ADMIN_TABLE.wrapper}>
            <table className={ADMIN_TABLE.table} role="table">
              <thead className={ADMIN_TABLE.thead}>
                <tr>
                  <th
                    scope="col"
                    className={ADMIN_TABLE.th}
                  >
                    {t("columns.image")}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    <button
                      type="button"
                      className={ADMIN_TABLE.sortButton}
                      onClick={() => handleSortClick("name")}
                    >
                      {t("columns.name")}
                      {renderSortIcon("name")}
                    </button>
                  </th>
                  <th scope="col" className="px-4 py-3">
                    <button
                      type="button"
                      className={ADMIN_TABLE.sortButton}
                      onClick={() => handleSortClick("role")}
                    >
                      {t("columns.role")}
                      {renderSortIcon("role")}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className="hidden px-4 py-3 font-medium text-gray-600 sm:table-cell dark:text-gray-300"
                  >
                    {t("columns.primaryGame")}
                  </th>
                  <th scope="col" className="hidden px-4 py-3 md:table-cell">
                    <button
                      type="button"
                      className={ADMIN_TABLE.sortButton}
                      onClick={() => handleSortClick("updated_at")}
                    >
                      {t("columns.updatedAt")}
                      {renderSortIcon("updated_at")}
                    </button>
                  </th>
                  <th
                    scope="col"
                    className={ADMIN_TABLE.th}
                  >
                    {t("columns.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className={ADMIN_TABLE.tbody}>
                {characters.map((character) => (
                  <tr
                    key={character.id}
                    className={`cursor-pointer ${ADMIN_TABLE.rowHover}`}
                    onClick={() => onEdit(character.id)}
                  >
                    <td className="px-4 py-3">
                      {character.mainImage ? (
                        <AppImage
                          src={character.mainImage}
                          alt={character.name}
                          width={40}
                          height={40}
                          className="h-10 w-10 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-700">
                          <Icon icon="fa:image" className="h-4 w-4 text-gray-400" />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                      {character.name}
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {character.role ?? "—"}
                    </td>
                    <td className="hidden px-4 py-3 text-gray-600 sm:table-cell dark:text-gray-300">
                      {character.primaryGame || "—"}
                    </td>
                    <td className="hidden px-4 py-3 text-gray-600 md:table-cell dark:text-gray-300">
                      {formatDate(character.updatedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onEdit(character.id)}
                          aria-label={t("editCharacter", { name: character.name })}
                          className={ADMIN_TABLE.actionButton}
                        >
                          <Icon icon="fa:edit" className="h-4 w-4" />
                        </Button>
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onDelete(character)}
                            aria-label={t("deleteCharacter", { name: character.name })}
                            className={`${ADMIN_TABLE.actionButton} text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300`}
                          >
                            <Icon icon="fa:trash" className="h-4 w-4" />
                          </Button>
                        )}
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
