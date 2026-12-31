"use client";

import React, { useEffect, useRef, useState } from "react";
import { SWRConfig, type SWRConfiguration } from "swr";
import { useAuth } from "@/hooks/useAuth";
import AdminSidebar from "./AdminSidebar";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { Icon } from "@iconify/react";
import { AdminAuthProvider } from "@/components/providers/AdminAuthProvider";
import { GlobalSyncJobsProvider } from "@/components/providers/GlobalSyncJobsProvider";
import type { AdminUser } from "@/types/admin-auth";

// Admin data only changes through admin actions, which revalidate explicitly:
// coming back to the tab must not refetch every mounted key.
const ADMIN_SWR_CONFIG: SWRConfiguration = { revalidateOnFocus: false };

interface AdminLayoutProps {
  /** Resolved and authorized by the server admin layout. */
  user: AdminUser;
  children: React.ReactNode;
}

export function AdminLayout({ user, children }: AdminLayoutProps) {
  const { signOut } = useAuth();
  const t = useTranslations("admin");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  // Prevent body scroll in admin layout — all scrolling happens inside <main>
  useEffect(() => {
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  // Close sidebar on resize/orientation change
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, []);

  return (
    <AdminAuthProvider user={user}>
      <SWRConfig value={ADMIN_SWR_CONFIG}>
        <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
          {/* Mobile sidebar toggle */}
          <Button
            ref={toggleRef}
            id="admin-sidebar-toggle"
            variant="ghost"
            size="icon"
            className="fixed top-3 left-3 z-30 min-h-[44px] min-w-[44px] lg:hidden"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? t("closeSidebar") : t("openSidebar")}
          >
            {sidebarOpen ? (
              <Icon icon="fa:times" className="h-5 w-5" />
            ) : (
              <Icon icon="fa:bars" className="h-5 w-5" />
            )}
          </Button>

          {/* Mobile sidebar overlay */}
          {sidebarOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" />}

          <AdminSidebar
            user={user}
            signOut={signOut}
            sidebarOpen={sidebarOpen}
            setSidebarOpen={setSidebarOpen}
            toggleRef={toggleRef}
          />
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className="flex h-14 shrink-0 items-center justify-end border-b border-gray-200 bg-white px-4 dark:border-gray-700 dark:bg-gray-900">
              <LanguageSwitcher />
            </div>
            <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900">
              <GlobalSyncJobsProvider>{children}</GlobalSyncJobsProvider>
            </main>
          </div>
        </div>
      </SWRConfig>
    </AdminAuthProvider>
  );
}
