"use client";

import { useCallback, useRef, useState } from "react";
import type { AdminUsage } from "@/types/admin-resource";

interface DeletableList<TRow> {
  remove: (row: TRow) => Promise<void>;
  checkUsage: (row: TRow) => Promise<AdminUsage | undefined>;
}

interface DeleteFlowCallbacks<TRow> {
  onDeleted?: (row: TRow) => void;
  onError?: (error: unknown, row: TRow) => void;
}

export function useAdminDeleteFlow<TRow>(
  list: DeletableList<TRow>,
  { onDeleted, onError }: DeleteFlowCallbacks<TRow> = {}
) {
  const [target, setTarget] = useState<TRow | null>(null);
  const [usage, setUsage] = useState<AdminUsage | undefined>(undefined);
  const [isDeleting, setIsDeleting] = useState(false);
  const currentTarget = useRef<TRow | null>(null);
  const { remove, checkUsage } = list;

  const request = useCallback(
    (row: TRow) => {
      currentTarget.current = row;
      setTarget(row);
      setUsage(undefined);
      checkUsage(row)
        .then((result) => {
          if (currentTarget.current === row) setUsage(result);
        })
        .catch(() => undefined);
    },
    [checkUsage]
  );

  const onClose = useCallback(() => {
    if (isDeleting) return;
    currentTarget.current = null;
    setTarget(null);
  }, [isDeleting]);

  const onConfirm = useCallback(async () => {
    if (!target) return;
    setIsDeleting(true);
    try {
      await remove(target);
      currentTarget.current = null;
      setTarget(null);
      onDeleted?.(target);
    } catch (error) {
      onError?.(error, target);
    } finally {
      setIsDeleting(false);
    }
  }, [target, remove, onDeleted, onError]);

  return {
    target,
    request,
    dialog: {
      isOpen: target !== null,
      usageCount: usage?.usageCount,
      blockingCount: usage?.blockingCount,
      isDeleting,
      onConfirm,
      onClose,
    },
  };
}
