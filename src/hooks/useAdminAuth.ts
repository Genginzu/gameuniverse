"use client";

import { useContext } from "react";
import { AdminAuthContext } from "@/components/providers/AdminAuthProvider";
import { getPermissionsForRole, getUserRoleFromUser } from "@/lib/utils/userRole";
import type { UserRole, AdminUser } from "@/types/admin-auth";

export type { UserRole, AdminUser };
export { getUserRoleFromUser };

export interface UseAdminAuthReturn {
  user: AdminUser | null;
  isAdmin: boolean;
  isContributor: boolean;
  canCreate: boolean;
  canRead: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

/** Admin user and permissions, as resolved by the server admin layout. */
export function useAdminAuth(): UseAdminAuthReturn {
  const user = useContext(AdminAuthContext);
  const role = user?.role ?? "user";

  return {
    user,
    isAdmin: role === "admin",
    isContributor: role === "contributor",
    ...getPermissionsForRole(role),
  };
}
