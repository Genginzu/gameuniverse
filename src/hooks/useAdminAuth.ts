"use client";

import { createClient } from "@/lib/supabase";
import { useEffect, useState } from "react";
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
  loading: boolean;
  error: Error | null;
}

export function useAdminAuth(): UseAdminAuthReturn {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const supabase = createClient();

  useEffect(() => {
    let mounted = true;

    const loadUser = async () => {
      try {
        const {
          data: { user: supabaseUser },
          error: authError,
        } = await supabase.auth.getUser();

        if (!mounted) return;

        if (authError || !supabaseUser) {
          setUser(null);
          setLoading(false);
          if (authError) setError(new Error(authError.message));
          return;
        }

        const role = getUserRoleFromUser(supabaseUser);
        setUser({
          id: supabaseUser.id,
          email: supabaseUser.email ?? "",
          role,
        });
        setError(null);
      } catch (err) {
        if (!mounted) return;
        setError(err instanceof Error ? err : new Error("Failed to load user"));
        setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadUser();

    return () => {
      mounted = false;
    };
    // supabase is a singleton — no need to re-run on reference change
  }, []);

  const role = user?.role ?? "user";
  const permissions = getPermissionsForRole(role);

  return {
    user,
    isAdmin: role === "admin",
    isContributor: role === "contributor",
    ...permissions,
    loading,
    error,
  };
}
