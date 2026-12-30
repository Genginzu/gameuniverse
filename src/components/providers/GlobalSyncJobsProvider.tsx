"use client";

import { createContext, type ReactNode } from "react";
import { useGlobalDownload } from "@/hooks/useGlobalDownload";
import { useGlobalSyncImport } from "@/hooks/useGlobalSyncImport";
import { useGlobalColorsSync } from "@/hooks/useGlobalColorsSync";
import { useGlobalMetascoreSync } from "@/hooks/useGlobalMetascoreSync";
import { useBatchSync } from "@/hooks/useBatchSync";

function useGlobalSyncJobState() {
  return {
    download: useGlobalDownload(),
    sync: useGlobalSyncImport(),
    screenshots: useBatchSync("/api/admin/global-sync/screenshots"),
    artworks: useBatchSync("/api/admin/global-sync/artworks"),
    videos: useBatchSync("/api/admin/global-sync/videos"),
    classifications: useBatchSync("/api/admin/global-sync/classifications"),
    languages: useBatchSync("/api/admin/global-sync/languages"),
    versions: useBatchSync("/api/admin/global-sync/versions"),
    playtime: useBatchSync("/api/admin/global-sync/playtime"),
    popularity: useBatchSync("/api/admin/global-sync/popularity"),
    colors: useGlobalColorsSync(),
    metascore: useGlobalMetascoreSync(),
  };
}

export type GlobalSyncJobs = ReturnType<typeof useGlobalSyncJobState>;

export const GlobalSyncJobsContext = createContext<GlobalSyncJobs | null>(null);

/**
 * Owns the browser-driven global sync loops at the admin shell level, so a
 * run keeps going while the admin navigates to other admin pages. Leaving the
 * admin, reloading or closing the browser tab still ends it.
 */
export function GlobalSyncJobsProvider({ children }: { children: ReactNode }) {
  const jobs = useGlobalSyncJobState();
  return <GlobalSyncJobsContext.Provider value={jobs}>{children}</GlobalSyncJobsContext.Provider>;
}
