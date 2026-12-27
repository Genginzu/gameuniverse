"use client";

import { createContext } from "react";
import type { AdminUser } from "@/types/admin-auth";

/**
 * Admin user resolved once by the server admin layout. Client admin code reads
 * it instead of calling `supabase.auth.getUser()` again.
 */
export const AdminAuthContext = createContext<AdminUser | null>(null);

interface AdminAuthProviderProps {
  user: AdminUser;
  children: React.ReactNode;
}

export function AdminAuthProvider({ user, children }: AdminAuthProviderProps) {
  return <AdminAuthContext.Provider value={user}>{children}</AdminAuthContext.Provider>;
}
