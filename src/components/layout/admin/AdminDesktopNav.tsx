"use client";

import { useRef } from "react";

import { useAdminRailState } from "@/hooks/useAdminRailState";
import type { AdminUser } from "@/types/admin-auth";

import { AdminRail } from "./AdminRail";
import { AdminSubSidebar } from "./AdminSubSidebar";

interface AdminDesktopNavProps {
  user: AdminUser;
  signOut: () => Promise<void>;
}

/** Desktop (lg+) admin navigation: category rail + sliding sub-sidebar, like the editorial shell. */
export function AdminDesktopNav({ user, signOut }: AdminDesktopNavProps) {
  const { openCategory, toggleCategory, closeCategory } = useAdminRailState();
  const railRef = useRef<HTMLDivElement>(null);

  return (
    <div className="hidden h-full shrink-0 lg:flex">
      <div ref={railRef} className="h-full">
        <AdminRail
          user={user}
          signOut={signOut}
          openCategory={openCategory}
          onToggleCategory={toggleCategory}
        />
      </div>
      <AdminSubSidebar categoryKey={openCategory} onClose={closeCategory} insideRefs={[railRef]} />
    </div>
  );
}
