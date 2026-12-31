"use client";

import useSWR from "swr";

import { ErrorType, type AppError } from "@/lib/error-handling";
import { fetcher } from "@/lib/swr/fetcher";
import type { AdminCommentDetail } from "@/types/admin-comments";

/** One character comment for the admin edit form (`GET /api/admin/comments/[id]`). */
export function useAdminCommentDetail(commentId: string | undefined) {
  const { data, error, isLoading } = useSWR<AdminCommentDetail>(
    commentId ? `/api/admin/comments/${commentId}` : null,
    fetcher,
    // The form copies the content once: a background refetch would not reach it.
    { revalidateOnFocus: false, revalidateOnReconnect: false }
  );

  return {
    comment: data ?? null,
    isLoading,
    hasError: Boolean(error),
    isNotFound: (error as AppError | undefined)?.type === ErrorType.NOT_FOUND,
  };
}
