"use client";

import { useCallback, useEffect, useState } from "react";

import { ADMIN_NAV_CATEGORY_KEYS } from "@/lib/navigation";
import type { AdminNavCategoryKey } from "@/types/navigation";

export const ADMIN_RAIL_STORAGE_KEY = "gu.admin.openCategory.v1";

const VALID_KEYS: ReadonlySet<string> = new Set(ADMIN_NAV_CATEGORY_KEYS);

function readPersistedCategory(): AdminNavCategoryKey | null {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ADMIN_RAIL_STORAGE_KEY) ?? "null");
    return typeof parsed === "string" && VALID_KEYS.has(parsed)
      ? (parsed as AdminNavCategoryKey)
      : null;
  } catch {
    return null;
  }
}

function writePersistedCategory(value: AdminNavCategoryKey | null): void {
  try {
    window.localStorage.setItem(ADMIN_RAIL_STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Quota exceeded or private mode: the sub-sidebar just won't be restored.
  }
}

/**
 * Which admin category has its sub-sidebar open, persisted in localStorage.
 * Starts closed on the server and reads storage after mount to avoid an
 * hydration mismatch.
 */
export function useAdminRailState() {
  const [openCategory, setOpenCategory] = useState<AdminNavCategoryKey | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setOpenCategory(readPersistedCategory());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) writePersistedCategory(openCategory);
  }, [openCategory, hydrated]);

  const toggleCategory = useCallback((key: AdminNavCategoryKey) => {
    setOpenCategory((current) => (current === key ? null : key));
  }, []);

  const closeCategory = useCallback(() => setOpenCategory(null), []);

  return { openCategory, toggleCategory, closeCategory };
}
