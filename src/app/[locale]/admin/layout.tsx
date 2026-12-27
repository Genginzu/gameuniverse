import { redirect } from "next/navigation";

import { AdminForbidden } from "@/components/layout/admin/AdminForbidden";
import { AdminLayout } from "@/components/layout/admin/AdminLayout";
import { ScopedIntlProvider } from "@/components/providers/ScopedIntlProvider";
import { createServerClient } from "@/lib/supabase-server";
import { getPermissionsForRole, getUserRoleFromUser } from "@/lib/utils/userRole";

// Admin pages are fully dynamic — no ISR/static generation needed
export const dynamic = "force-dynamic";

interface AdminLayoutPageProps {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}

/**
 * Checks the session and role on the server before any admin page renders:
 * signed-out visitors go to sign-in, and other users get the 403 page
 * without the admin shell or page content.
 */
export default async function AdminLayoutPage({ children, params }: AdminLayoutPageProps) {
  const { locale } = await params;
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/${locale}/auth?mode=signin`);
  }

  const role = getUserRoleFromUser(user);
  if (!getPermissionsForRole(role).canRead) {
    return <AdminForbidden locale={locale} />;
  }

  return (
    <ScopedIntlProvider locale={locale} scope="admin">
      <AdminLayout user={{ id: user.id, email: user.email ?? "", role }}>{children}</AdminLayout>
    </ScopedIntlProvider>
  );
}
